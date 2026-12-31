package vn.duongviet.overlay

import android.Manifest
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.util.Log
import android.util.Size
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.nio.FloatBuffer
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Camera goc Kotlin cho Duong Viet (Minh chot 2026-12-31: lam cho muot,
 * khong cho model nua, khong giam nhip quet).
 *
 * CameraX mo camera sau, PreviewView nam sau WebView trong suot de giao
 * dien web (sheet, chip, canh bao) giu nguyen. ImageAnalysis giu khung
 * moi nhat, khung thua bo thang khong xep hang.
 *
 * Nhan dien tren may bang ONNX Runtime Android. Model KHONG dong san
 * trong APK (2026-12-31, Minh chot giam dung luong): lan dau mo camera
 * tai tu kho model ve bo nho may, chi giu ban moi nhat, ban moi ve ep
 * xoa ban cu, tai loi bao loi khong lui ban cu:
 *  - Model bien/camera 108 lop, input 640: khung day du (bien + den
 *    giao thong) roi 3 tile phong to vung tren (chi lay CCTV/CCTV_gantry),
 *    dung thu tu va nguong nhu ban web (bien 0.60 o web, camera 0.45).
 *  - Model xe COCO 416: chi khung day du (cat vung tren se mat xe truoc
 *    mat va sai khoang cach), chay xen ke khi cong tac xe gan bat.
 * Ket qua gui ve web qua su kien "detections"; web hien chip/doc giong/
 * bao cao nhu cu. Khong co plugin (ban web) thi web tu dung camera web.
 */
@CapacitorPlugin(
    name = "NativeCam",
    permissions = [Permission(alias = "camera", strings = [Manifest.permission.CAMERA])]
)
class NativeCamPlugin : Plugin() {

    companion object {
        private const val TAG = "DkNativeCam"
        private const val SIGN_SIZE = 640
        private const val VEH_SIZE = 416
        private val SIGN_CLASSES = arrayOf(
            "B.8a","CCTV","DenDo","DenXanh","HF10-chuong-ngai-vat","HF31-cam-xe-may-re",
            "HF44-cam-xe-buyt","HF71-cam-oto-quay-dau-re-trai","I.407a","I.409","I.420",
            "I.421","I.423a","I.434a","I.437","I.438","I.442","I.443","P.102","P.103a",
            "P.103b","P.103c","P.104","P.106a","P.107","P.111","P.117","P.122","P.123a",
            "P.123b","P.124a","P.124b","P.124b1","P.124c","P.124d","P.125","P.127*10",
            "P.127*100","P.127*110","P.127*120","P.127*20","P.127*30","P.127*40",
            "P.127*50","P.127*60","P.127*70","P.127*80","P.127*90","P.128","P.129",
            "P.130","P.131a","P.131b","P.131c","P.133","P.134","P.134*50","P.135",
            "P.136","P.137","P.139","R.301a","R.301b","R.301c","R.301d","R.301e",
            "R.302a","R.303","R.306*60","R.415a","S.505a*Xe máy","S.505a*Xe tải",
            "S.505a*Xe tải và công","W.201","W.201a","W.201b","W.202","W.202b","W.203",
            "W.203a","W.203b","W.203c","W.205","W.205a","W.205b","W.205c","W.207",
            "W.208","W.209","W.210","W.212","W.220","W.221a","W.221b","W.222a","W.224",
            "W.225","W.227","W.228a","W.233","W.235","W.239b","W.244","W.245a","W.246a",
            "W.246c","I.408","CCTV_gantry"
        )
        private val VEH_CLASSES = setOf(2, 3, 5, 7)
    }

    private data class Det(
        val sign: String, val conf: Float,
        val x: Float, val y: Float, val w: Float, val h: Float, val src: String
    )

    private val analysisExecutor = Executors.newSingleThreadExecutor()
    private val busy = AtomicBoolean(false)
    @Volatile private var running = false
    @Volatile private var tilesOn = true
    @Volatile private var vehOn = false
    private var cycleCount = 0L

    private var previewView: PreviewView? = null
    private var provider: ProcessCameraProvider? = null
    private var ortEnv: OrtEnvironment? = null
    private var signSession: OrtSession? = null
    private var vehSession: OrtSession? = null
    private var savedWebViewBg: Int? = null
    @Volatile private var signModelFile = "sign108-cctv-trial-2-fp16.onnx"
    @Volatile private var signModelUrl = "https://dk-model-duongviet.pages.dev/sign108-cctv-trial-2-fp16.onnx"
    @Volatile private var signModelBytes = 19167093L
    @Volatile private var modelError: String? = null

    @PluginMethod
    fun start(call: PluginCall) {
        tilesOn = call.getBoolean("tiles", true) ?: true
        vehOn = call.getBoolean("veh", false) ?: false
        call.getString("signFile")?.takeIf { it.endsWith(".onnx") && !it.contains("/") }?.let { signModelFile = it }
        call.getString("signUrl")?.takeIf { it.startsWith("https://") }?.let { signModelUrl = it }
        call.getLong("signBytes")?.let { if (it > 0) signModelBytes = it }
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            requestPermissionForAlias("camera", call, "cameraPermCallback")
            return
        }
        startCamera(call)
    }

    @PermissionCallback
    fun cameraPermCallback(call: PluginCall) {
        if (getPermissionState("camera") == PermissionState.GRANTED) startCamera(call)
        else call.reject("Chưa có quyền camera", "camera_denied")
    }

    @PluginMethod
    fun setOptions(call: PluginCall) {
        call.getBoolean("tiles")?.let { tilesOn = it }
        call.getBoolean("veh")?.let { vehOn = it }
        call.resolve()
    }

    @PluginMethod
    fun setPreviewVisible(call: PluginCall) {
        val visible = call.getBoolean("visible", true) ?: true
        activity?.runOnUiThread {
            previewView?.visibility = if (visible) View.VISIBLE else View.GONE
        }
        call.resolve()
    }

    @PluginMethod
    fun stop(call: PluginCall) {
        stopCamera()
        call.resolve()
    }

    override fun handleOnDestroy() {
        stopCamera()
        analysisExecutor.shutdown()
        super.handleOnDestroy()
    }

    private fun ensureSessions(): Boolean {
        if (signSession != null) return true
        return try {
            val env = OrtEnvironment.getEnvironment()
            ortEnv = env
            val opts = OrtSession.SessionOptions().apply {
                setIntraOpNumThreads(3)
                setInterOpNumThreads(1)
                setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT)
                try { addNnapi() } catch (e: Exception) { Log.w(TAG, "NNAPI khong dung duoc: ${e.message}") }
            }
            val signFile = ensureModel(signModelFile, signModelUrl, signModelBytes, "mô hình biển/camera")
            signSession = env.createSession(signFile.readBytes(), opts)
            try {
                val vehFile = ensureModel(
                    "yolo11n_416.onnx",
                    "https://huggingface.co/vitorsalomao/yolo11n-onnx/resolve/main/yolo11n_416.onnx",
                    0L, "mô hình xe"
                )
                vehSession = env.createSession(vehFile.readBytes(), opts)
            } catch (e: Exception) {
                Log.w(TAG, "Khong nap duoc model xe: ${e.message}")
            }
            true
        } catch (e: Exception) {
            Log.e(TAG, "Khong nap duoc model bien", e)
            modelError = e.message
            false
        }
    }

    /**
     * Model nam trong bo nho may (filesDir/models), chi giu ban moi nhat:
     * file dich dung ten + dung dung luong thi dung ngay, khong tai lai.
     * Ban moi khac ten thi xoa sach model cu truoc khi tai; tai loi nem
     * loi ra ngoai, khong lui ve ban cu (Minh chot).
     */
    private fun ensureModel(name: String, url: String, expectedBytes: Long, label: String): File {
        val dir = File(context.filesDir, "models").apply { mkdirs() }
        val dest = File(dir, name)
        if (dest.exists() && dest.length() > 1000000 &&
            (expectedBytes <= 0 || dest.length() == expectedBytes)) {
            // Don model cu con sot lai, chi giu ban dang dung + model xe.
            dir.listFiles()?.forEach {
                if (it.name.endsWith(".onnx") && it.name != name && it.name != "yolo11n_416.onnx" &&
                    name != "yolo11n_416.onnx") it.delete()
            }
            return dest
        }
        if (name != "yolo11n_416.onnx") {
            dir.listFiles()?.forEach {
                if (it.name.endsWith(".onnx") && it.name != "yolo11n_416.onnx") it.delete()
            }
        } else if (dest.exists()) dest.delete()
        val tmp = File(dir, name + ".part")
        if (tmp.exists()) tmp.delete()
        notifyListeners("modelProgress", JSObject().apply {
            put("label", label); put("pct", 0)
        })
        val conn = URL(url).openConnection() as HttpURLConnection
        conn.connectTimeout = 15000
        conn.readTimeout = 30000
        conn.instanceFollowRedirects = true
        try {
            if (conn.responseCode !in 200..299) {
                throw Exception("máy chủ model trả " + conn.responseCode)
            }
            val total = if (expectedBytes > 0) expectedBytes else conn.contentLengthLong
            var done = 0L
            var lastPct = -1
            conn.inputStream.use { input ->
                tmp.outputStream().use { out ->
                    val buf = ByteArray(65536)
                    while (true) {
                        val n = input.read(buf)
                        if (n < 0) break
                        out.write(buf, 0, n)
                        done += n
                        if (total > 0) {
                            val pct = (done * 100 / total).toInt()
                            if (pct != lastPct && pct % 5 == 0) {
                                lastPct = pct
                                notifyListeners("modelProgress", JSObject().apply {
                                    put("label", label); put("pct", pct)
                                })
                            }
                        }
                    }
                }
            }
        } finally {
            conn.disconnect()
        }
        if (tmp.length() < 1000000 || (expectedBytes > 0 && tmp.length() != expectedBytes)) {
            val got = tmp.length()
            tmp.delete()
            throw Exception("tải $label không đủ dung lượng ($got byte)")
        }
        if (!tmp.renameTo(dest)) {
            tmp.copyTo(dest, overwrite = true)
            tmp.delete()
        }
        notifyListeners("modelProgress", JSObject().apply {
            put("label", label); put("pct", 100)
        })
        return dest
    }

    private fun startCamera(call: PluginCall) {
        val act = activity ?: run { call.reject("Không có activity"); return }
        analysisExecutor.execute {
            if (!ensureSessions()) {
                act.runOnUiThread { call.reject("Không tải/nạp được mô hình mới nhất: " + (modelError ?: "lỗi không rõ") + ". Kiểm tra mạng rồi mở lại camera.", "model_load") }
                return@execute
            }
            act.runOnUiThread { bindCamera(call) }
        }
    }

    private fun bindCamera(call: PluginCall) {
        val act = activity ?: run { call.reject("Không có activity"); return }
        try {
            val webView = bridge.webView
            val parent = webView.parent as? ViewGroup
            if (previewView == null) {
                previewView = PreviewView(act).apply {
                    layoutParams = FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    )
                    scaleType = PreviewView.ScaleType.FILL_CENTER
                    implementationMode = PreviewView.ImplementationMode.COMPATIBLE
                }
            }
            if (previewView!!.parent == null && parent != null) {
                parent.addView(previewView, 0)
            }
            previewView!!.visibility = View.VISIBLE
            if (savedWebViewBg == null) savedWebViewBg = Color.TRANSPARENT
            webView.setBackgroundColor(Color.TRANSPARENT)

            val future = ProcessCameraProvider.getInstance(act)
            future.addListener({
                try {
                    val p = future.get()
                    provider = p
                    val preview = Preview.Builder().build().also {
                        it.setSurfaceProvider(previewView!!.surfaceProvider)
                    }
                    val analysis = ImageAnalysis.Builder()
                        .setTargetResolution(Size(1280, 720))
                        .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                        .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
                        .build()
                    analysis.setAnalyzer(analysisExecutor) { proxy -> analyze(proxy) }
                    p.unbindAll()
                    p.bindToLifecycle(
                        act as LifecycleOwner,
                        CameraSelector.DEFAULT_BACK_CAMERA,
                        preview, analysis
                    )
                    running = true
                    val ret = JSObject()
                    ret.put("ok", true)
                    ret.put("vehModel", vehSession != null)
                    call.resolve(ret)
                } catch (e: Exception) {
                    Log.e(TAG, "Mo camera loi", e)
                    call.reject("Không mở được camera: ${e.message}", "camera_open")
                }
            }, ContextCompat.getMainExecutor(act))
        } catch (e: Exception) {
            Log.e(TAG, "Bind camera loi", e)
            call.reject("Không mở được camera: ${e.message}", "camera_open")
        }
    }

    private fun stopCamera() {
        running = false
        activity?.runOnUiThread {
            try { provider?.unbindAll() } catch (e: Exception) { }
            previewView?.visibility = View.GONE
            (previewView?.parent as? ViewGroup)?.removeView(previewView)
            previewView = null
            try { bridge.webView.setBackgroundColor(Color.parseColor("#0f172a")) } catch (e: Exception) { }
        }
    }

    private fun analyze(proxy: ImageProxy) {
        if (!running || !busy.compareAndSet(false, true)) {
            proxy.close()
            return
        }
        val t0 = System.currentTimeMillis()
        try {
            val bmp = proxyToBitmap(proxy) ?: return
            val dets = scanSigns(bmp)
            var veh: JSObject? = null
            cycleCount++
            if (vehOn && vehSession != null && cycleCount % 2L == 0L) {
                veh = scanVehicle(bmp)
            }
            val arr = JSArray()
            for (d in dets) {
                val o = JSObject()
                o.put("sign", d.sign)
                o.put("conf", d.conf.toDouble())
                o.put("x", d.x.toDouble()); o.put("y", d.y.toDouble())
                o.put("w", d.w.toDouble()); o.put("h", d.h.toDouble())
                o.put("src", d.src)
                arr.put(o)
            }
            val data = JSObject()
            data.put("dets", arr)
            if (veh != null) data.put("veh", veh)
            data.put("inferMs", (System.currentTimeMillis() - t0).toInt())
            notifyListeners("detections", data)
            if (!bmp.isRecycled) bmp.recycle()
        } catch (e: Exception) {
            Log.e(TAG, "Quet loi", e)
        } finally {
            busy.set(false)
            proxy.close()
        }
    }

    private fun proxyToBitmap(proxy: ImageProxy): Bitmap? {
        val plane = proxy.planes.firstOrNull() ?: return null
        val w = proxy.width; val h = proxy.height
        val rowStride = plane.rowStride; val pixelStride = plane.pixelStride
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val buffer = plane.buffer
        if (pixelStride == 4 && rowStride == w * 4) {
            buffer.rewind()
            bmp.copyPixelsFromBuffer(buffer)
        } else {
            val pixels = IntArray(w * h)
            val row = ByteArray(rowStride)
            for (y in 0 until h) {
                buffer.position(y * rowStride)
                buffer.get(row, 0, min(rowStride, buffer.remaining()))
                for (x in 0 until w) {
                    val i = x * pixelStride
                    val r = row[i].toInt() and 0xFF
                    val g = row[i + 1].toInt() and 0xFF
                    val b = row[i + 2].toInt() and 0xFF
                    pixels[y * w + x] = Color.rgb(r, g, b)
                }
            }
            bmp.setPixels(pixels, 0, w, 0, 0, w, h)
        }
        val rot = proxy.imageInfo.rotationDegrees
        if (rot == 0) return bmp
        val m = Matrix().apply { postRotate(rot.toFloat()) }
        val rotated = Bitmap.createBitmap(bmp, 0, 0, w, h, m, true)
        if (rotated !== bmp) bmp.recycle()
        return rotated
    }

    /** Letterbox mot vung cua khung vao input size x size, tra input + hinh hoc. */
    private fun letterbox(
        bmp: Bitmap, rx: Int, ry: Int, rw: Int, rh: Int, size: Int
    ): Triple<FloatBuffer, Float, Pair<Int, Int>> {
        val scale = min(size.toFloat() / rw, size.toFloat() / rh)
        val nw = max(1, (rw * scale).roundToInt())
        val nh = max(1, (rh * scale).roundToInt())
        val ox = (size - nw) / 2
        val oy = (size - nh) / 2
        val canvasBmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(canvasBmp)
        canvas.drawColor(Color.rgb(114, 114, 114))
        val paint = Paint(Paint.FILTER_BITMAP_FLAG)
        val src = android.graphics.Rect(rx, ry, rx + rw, ry + rh)
        val dst = android.graphics.Rect(ox, oy, ox + nw, oy + nh)
        canvas.drawBitmap(bmp, src, dst, paint)
        val pixels = IntArray(size * size)
        canvasBmp.getPixels(pixels, 0, size, 0, 0, size, size)
        canvasBmp.recycle()
        val input = FloatBuffer.allocate(3 * size * size)
        val plane = size * size
        for (i in pixels.indices) {
            val p = pixels[i]
            input.put(i, ((p shr 16) and 0xFF) / 255f)
            input.put(plane + i, ((p shr 8) and 0xFF) / 255f)
            input.put(2 * plane + i, (p and 0xFF) / 255f)
        }
        input.rewind()
        return Triple(input, scale, Pair(ox, oy))
    }

    private fun runModel(
        session: OrtSession, input: FloatBuffer, size: Int
    ): Array<FloatArray>? {
        val env = ortEnv ?: return null
        val tensor = OnnxTensor.createTensor(
            env, input, longArrayOf(1, 3, size.toLong(), size.toLong())
        )
        tensor.use {
            val result = session.run(mapOf("images" to tensor))
            result.use {
                @Suppress("UNCHECKED_CAST")
                val out = result[0].value as? Array<Array<FloatArray>> ?: return null
                return out[0]
            }
        }
    }

    private fun scanSigns(bmp: Bitmap): List<Det> {
        val session = signSession ?: return emptyList()
        val w = bmp.width; val h = bmp.height
        val roiH = (h * 0.78f).roundToInt()
        data class Region(val kind: String, val x: Int, val y: Int, val rw: Int, val rh: Int)
        val regions = mutableListOf(Region("full", 0, 0, w, roiH))
        if (tilesOn) {
            val tw = (w * 0.55f).roundToInt()
            val th = (roiH * 0.62f).roundToInt()
            // Tile giua truoc: camera/bien phia truoc thuong o giua khung.
            regions.add(Region("tile", (w * 0.225f).roundToInt(), 0, tw, th))
            regions.add(Region("tile", 0, 0, tw, th))
            regions.add(Region("tile", w - tw, 0, tw, th))
        }
        val merged = mutableListOf<Det>()
        val t0 = System.currentTimeMillis()
        for (region in regions) {
            if (region.kind == "tile") {
                if (merged.any { (it.sign == "CCTV" || it.sign == "CCTV_gantry") && it.conf >= 0.45f }) break
                if (System.currentTimeMillis() - t0 > 2600) break
            }
            val (input, scale, origin) = letterbox(bmp, region.x, region.y, region.rw, region.rh, SIGN_SIZE)
            val out = runModel(session, input, SIGN_SIZE) ?: continue
            val anchors = out[0].size
            val raw = mutableListOf<Det>()
            for (a in 0 until anchors) {
                var best = 0f; var bestCls = -1
                for (k in SIGN_CLASSES.indices) {
                    val sc = out[4 + k][a]
                    if (sc > best) { best = sc; bestCls = k }
                }
                if (best >= 0.10f && bestCls >= 0) {
                    raw.add(
                        Det(
                            SIGN_CLASSES[bestCls], best,
                            out[0][a], out[1][a], out[2][a], out[3][a], region.kind
                        )
                    )
                }
            }
            for (d in nms(raw)) {
                if (region.kind != "full" && d.sign != "CCTV" && d.sign != "CCTV_gantry") continue
                merged.add(
                    Det(
                        d.sign, d.conf,
                        (region.x + (d.x - origin.first) / scale) / w * SIGN_SIZE,
                        (region.y + (d.y - origin.second) / scale) / roiH * SIGN_SIZE,
                        (d.w / scale) / w * SIGN_SIZE,
                        (d.h / scale) / roiH * SIGN_SIZE,
                        region.kind
                    )
                )
            }
        }
        return nms(merged)
    }

    private fun scanVehicle(bmp: Bitmap): JSObject? {
        val session = vehSession ?: return null
        val w = bmp.width; val h = bmp.height
        val (input, scale, origin) = letterbox(bmp, 0, 0, w, h, VEH_SIZE)
        val out = runModel(session, input, VEH_SIZE) ?: return null
        val anchors = out[0].size
        var bestObj: JSObject? = null
        var bestWf = 0f
        for (a in 0 until anchors) {
            var best = 0f; var bestCls = -1
            for (k in 0 until 80) {
                val sc = out[4 + k][a]
                if (sc > best) { best = sc; bestCls = k }
            }
            if (best < 0.4f || bestCls !in VEH_CLASSES) continue
            val cx = ((out[0][a] - origin.first) / scale) / w
            val bottom = ((out[1][a] + out[3][a] / 2f - origin.second) / scale) / h
            val wf = (out[2][a] / scale) / w
            if (cx < 0.28f || cx > 0.72f || bottom < 0.35f || wf < 0.035f) continue
            if (wf > bestWf) {
                bestWf = wf
                bestObj = JSObject().apply {
                    put("cls", bestCls)
                    put("conf", best.toDouble())
                    put("cx", cx.toDouble())
                    put("bottom", bottom.toDouble())
                    put("wf", wf.toDouble())
                }
            }
        }
        val data = JSObject()
        if (bestObj != null) data.put("near", bestObj)
        return data
    }

    private fun nms(dets: List<Det>): List<Det> {
        val sorted = dets.sortedByDescending { it.conf }
        val kept = mutableListOf<Det>()
        for (d in sorted) {
            val dup = kept.any { k ->
                if (k.sign != d.sign) false else {
                    val x1 = max(k.x - k.w / 2, d.x - d.w / 2)
                    val y1 = max(k.y - k.h / 2, d.y - d.h / 2)
                    val x2 = min(k.x + k.w / 2, d.x + d.w / 2)
                    val y2 = min(k.y + k.h / 2, d.y + d.h / 2)
                    val inter = max(0f, x2 - x1) * max(0f, y2 - y1)
                    inter / (k.w * k.h + d.w * d.h - inter + 1e-9f) > 0.45f
                }
            }
            if (!dup) kept.add(d)
        }
        return kept
    }
}
