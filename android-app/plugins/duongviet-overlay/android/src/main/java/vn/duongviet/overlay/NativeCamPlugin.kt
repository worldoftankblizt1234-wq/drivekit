package vn.duongviet.overlay

import android.Manifest
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Rect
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
import kotlin.math.abs
import kotlin.math.ln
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
 *  - Them 1 luot luoi gop 3x3 (Minh chot 2026-12-31, do tren may tinh:
 *    hien tai + luoi chat A 18->22/24, camera B 14->15/17): khung yeu
 *    duoi nguong cua full+tile gop voi khung CV re (mau/canh, vung tren
 *    68%) khu trung top 9, ghep 1 anh 640 roi soi 1 luot, nguong chat
 *    bien 0.75 / CCTV 0.55, den giao thong khong vao luoi (chi full).
 *    Luoi chi chay khi tile bat; loi CV/luoi thi bo qua, giu ket qua cu.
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

    /** Khung cat vuong theo pixel goc cua khung hinh. */
    private data class CropBox(val x1: Float, val y1: Float, val x2: Float, val y2: Float)

    /** Ung vien CV theo toa do anh phan tich thu nho. */
    private data class CvCand(val x: Int, val y: Int, val w: Int, val h: Int, val score: Float)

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
    @Volatile private var lastScanDetail: String = ""
    @Volatile private var accelMode: String = "cpu"
    // Bo dem tai dung (quet noi tiep tren 1 thread phan tich): tranh cap
    // phat FloatBuffer/pixels/bitmap 640 moi luot gay GC tren may 4GB.
    private val inputBuffers = HashMap<Int, FloatBuffer>()
    private val pixelBuffers = HashMap<Int, IntArray>()
    private val canvasBitmaps = HashMap<Int, Bitmap>()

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
            // XNNPACK: thu vien CPU toi uu cho ARM (SIMD), nhanh hon CPU EP
            // thuong 1,5-2x tren model floating point. XNNPACK co threadpool
            // rieng nen intra-op cua ORT de 1 va tat spinning tranh tranh
            // CPU (khuyen nghi cua ONNX Runtime). Khong dung NNAPI: tren may
            // yeu no chia model thanh nhieu manh roi lui CPU, cham hon.
            val cores = Runtime.getRuntime().availableProcessors()
            val xnnThreads = min(max(cores - 2, 2), 6)
            fun makeOpts(useXnnpack: Boolean) = OrtSession.SessionOptions().apply {
                setInterOpNumThreads(1)
                setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT)
                if (useXnnpack) {
                    setIntraOpNumThreads(1)
                    addConfigEntry("session.intra_op.allow_spinning", "0")
                    addXnnpack(mapOf("intra_op_num_threads" to xnnThreads.toString()))
                } else {
                    setIntraOpNumThreads(min(max(cores - 2, 2), 4))
                }
            }
            val signFile = ensureModel(signModelFile, signModelUrl, signModelBytes, "mô hình biển/camera")
            val signBytes = signFile.readBytes()
            signSession = try {
                env.createSession(signBytes, makeOpts(true)).also { accelMode = "xnnpack" }
            } catch (e: Exception) {
                Log.w(TAG, "XNNPACK loi, lui CPU: ${e.message}")
                env.createSession(signBytes, makeOpts(false)).also { accelMode = "cpu" }
            }
            val opts = makeOpts(accelMode == "xnnpack")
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
            // Nen cua so/decor/parent trong suot: preview nam sau WebView,
            // lop nao con dac la preview den du quet van chay (REDMI 31/12).
            try {
                act.window.setBackgroundDrawableResource(android.R.color.transparent)
                act.window.decorView.setBackgroundColor(Color.TRANSPARENT)
                (act.window.decorView as? ViewGroup)?.let { decor ->
                    for (i in 0 until decor.childCount) {
                        decor.getChildAt(i).setBackgroundColor(Color.TRANSPARENT)
                    }
                }
                parent?.setBackgroundColor(Color.TRANSPARENT)
                (parent?.parent as? View)?.setBackgroundColor(Color.TRANSPARENT)
            } catch (e: Exception) { }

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
            // Kich thuoc khung da xoay de web anh xa khung bao dung
            // preview FILL_CENTER (object-fit:cover).
            data.put("frameW", bmp.width)
            data.put("frameH", bmp.height)
            if (veh != null) data.put("veh", veh)
            data.put("inferMs", (System.currentTimeMillis() - t0).toInt())
            data.put("scanDetail", lastScanDetail)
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
        val canvasBmp = canvasBitmaps.getOrPut(size) {
            Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        }
        val canvas = Canvas(canvasBmp)
        canvas.drawColor(Color.rgb(114, 114, 114))
        val paint = Paint(Paint.FILTER_BITMAP_FLAG)
        val src = Rect(rx, ry, rx + rw, ry + rh)
        val dst = Rect(ox, oy, ox + nw, oy + nh)
        canvas.drawBitmap(bmp, src, dst, paint)
        val input = bitmapToInput(canvasBmp, size)
        return Triple(input, scale, Pair(ox, oy))
    }

    /** Bitmap vuong size x size -> tensor NCHW chuan hoa 0..1 (bo dem tai dung). */
    private fun bitmapToInput(bmp: Bitmap, size: Int): FloatBuffer {
        val pixels = pixelBuffers.getOrPut(size) { IntArray(size * size) }
        bmp.getPixels(pixels, 0, size, 0, 0, size, size)
        val input = inputBuffers.getOrPut(size) {
            java.nio.ByteBuffer.allocateDirect(3 * size * size * 4)
                .order(java.nio.ByteOrder.nativeOrder()).asFloatBuffer()
        }
        val plane = size * size
        val inv = 1f / 255f
        for (i in pixels.indices) {
            val px = pixels[i]
            input.put(i, ((px shr 16) and 0xFF) * inv)
            input.put(plane + i, ((px shr 8) and 0xFF) * inv)
            input.put(2 * plane + i, (px and 0xFF) * inv)
        }
        input.rewind()
        return input
    }

    /**
     * Chay model, tra FloatBuffer tho + so anchor. Doc thang buffer cua
     * tensor: lay .value thanh Array<FloatArray> sao chep 112x8400 float
     * moi luot, tren may yeu ton hang chuc ms/luot vo ich.
     * Bo cuc: [1, 4+soLop, anchors], phan tu (k, a) o vi tri k*anchors+a.
     */
    private fun runModel(
        session: OrtSession, input: FloatBuffer, size: Int
    ): Pair<FloatBuffer, Int>? {
        val env = ortEnv ?: return null
        val tensor = OnnxTensor.createTensor(
            env, input, longArrayOf(1, 3, size.toLong(), size.toLong())
        )
        tensor.use {
            val result = session.run(mapOf("images" to tensor))
            result.use {
                val outTensor = result[0] as? OnnxTensor ?: return null
                val shape = outTensor.info.shape
                val anchors = shape[2].toInt()
                val buf = outTensor.floatBuffer
                val copy = FloatBuffer.allocate(buf.remaining())
                copy.put(buf)
                copy.rewind()
                return Pair(copy, anchors)
            }
        }
    }

    /** Giai ma ket qua tho thanh Det (toa do input), loc conf >= floor. */
    private fun decode(
        out: FloatBuffer, anchors: Int, classes: Array<String>, floor: Float, src: String
    ): MutableList<Det> {
        val raw = mutableListOf<Det>()
        val nc = classes.size
        for (a in 0 until anchors) {
            var best = 0f; var bestCls = -1
            var idx = 4 * anchors + a
            for (k in 0 until nc) {
                val sc = out.get(idx)
                if (sc > best) { best = sc; bestCls = k }
                idx += anchors
            }
            if (best >= floor && bestCls >= 0) {
                raw.add(
                    Det(
                        classes[bestCls], best,
                        out.get(a), out.get(anchors + a),
                        out.get(2 * anchors + a), out.get(3 * anchors + a), src
                    )
                )
            }
        }
        return raw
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
            // Chi 1 tile giua (do 31/12 giu 640: full+tile giua+luoi 3
            // luot nhanh hon 37% so voi full+3tile+luoi 5 luot, chat
            // luong ngang moi mat). Tile trai/phai bo: luoi 9 o da soi
            // khung yeu + CV toan vung tren thay phan do.
            regions.add(Region("tile", (w * 0.225f).roundToInt(), 0, tw, th))
        }
        val merged = mutableListOf<Det>()
        val poolAll = mutableListOf<Det>()
        val t0 = System.currentTimeMillis()
        // Chay NOI TIEP tung vung: XNNPACK tu song song ben trong bang
        // threadpool rieng. Ban cu chay 4 vung song song, moi vung 2
        // thread, tong 8 thread tranh nhau tren CPU yeu -> 5,6s/luot.
        for (region in regions) {
            try {
                val (input, scale, origin) = letterbox(bmp, region.x, region.y, region.rw, region.rh, SIGN_SIZE)
                val (out, anchors) = runModel(session, input, SIGN_SIZE) ?: continue
                val raw = decode(out, anchors, SIGN_CLASSES, 0.08f, region.kind)
                for (d in nms(raw)) {
                    val mapped = Det(
                        d.sign, d.conf,
                        (region.x + (d.x - origin.first) / scale) / w * SIGN_SIZE,
                        (region.y + (d.y - origin.second) / scale) / roiH * SIGN_SIZE,
                        (d.w / scale) / w * SIGN_SIZE,
                        (d.h / scale) / roiH * SIGN_SIZE,
                        region.kind
                    )
                    poolAll.add(mapped)
                    if (region.kind == "full" || d.sign == "CCTV" || d.sign == "CCTV_gantry") {
                        merged.add(mapped)
                    }
                }
            } catch (e: Exception) {
                Log.w(TAG, "Vung quet loi: ${e.message}")
            }
        }
        val regionsMs = System.currentTimeMillis() - t0
        var gridMs = 0L
        // May da cham o full+tile thi bo luoi luot nay, tra ket qua ngay
        // thay vi cong them hon 1 giay nua.
        if (tilesOn && regionsMs < 1500) {
            val g0 = System.currentTimeMillis()
            try {
                merged.addAll(gridScan(session, bmp, w, h, roiH, poolAll))
            } catch (e: Exception) {
                // Luoi loi thi bo qua, ket qua full+tile van tra ve nhu cu.
                Log.w(TAG, "Luoi 9 o loi, bo qua: ${e.message}")
            }
            gridMs = System.currentTimeMillis() - g0
        }
        lastScanDetail = "vùng " + regionsMs + "ms, lưới " + gridMs + "ms, " + accelMode
        return nms(merged)
    }

    private fun isCam(sign: String): Boolean = sign == "CCTV" || sign == "CCTV_gantry"

    /** Nguong canh bao web: bien 0.60, camera 0.45. */
    private fun alertThr(sign: String): Float = if (isCam(sign)) 0.45f else 0.60f

    private fun interArea(a: Det, b: Det): Float {
        val x1 = max(a.x - a.w / 2, b.x - b.w / 2)
        val y1 = max(a.y - a.h / 2, b.y - b.h / 2)
        val x2 = min(a.x + a.w / 2, b.x + b.w / 2)
        val y2 = min(a.y + a.h / 2, b.y + b.h / 2)
        return max(0f, x2 - x1) * max(0f, y2 - y1)
    }

    private fun iou(a: Det, b: Det): Float {
        val inter = interArea(a, b)
        return inter / (a.w * a.h + b.w * b.h - inter + 1e-9f)
    }

    private fun cropIou(a: CropBox, b: CropBox): Float {
        val iw = max(0f, min(a.x2, b.x2) - max(a.x1, b.x1))
        val ih = max(0f, min(a.y2, b.y2) - max(a.y1, b.y1))
        val inter = iw * ih
        val aa = (a.x2 - a.x1) * (a.y2 - a.y1)
        val bb = (b.x2 - b.x1) * (b.y2 - b.y1)
        return inter / (aa + bb - inter + 1e-9f)
    }

    /**
     * Luoi gop 3x3 mot luot model: khung yeu duoi nguong (full+tile, tru
     * den giao thong) truoc, khung CV re sau, khu trung IoU > 0.3, top 9.
     * Moi khung cat vuong ghep vao o 213px (trong 209px, vien xam) cua
     * anh 640; ket qua anh xa nguoc theo o chua tam, nguong chat bien
     * 0.75 / CCTV 0.55, src "grid". Loi CV thi chi dung khung yeu.
     */
    private fun gridScan(
        session: OrtSession, bmp: Bitmap, w: Int, h: Int, roiH: Int, poolAll: List<Det>
    ): List<Det> {
        // Pool yeu: khu trung cheo lop IoU > 0.35 nhu ban do, xep conf giam.
        val weakSorted = poolAll
            .filter { it.sign != "DenDo" && it.sign != "DenXanh" && it.conf < alertThr(it.sign) }
            .sortedByDescending { it.conf }
        val weakKept = mutableListOf<Det>()
        for (d in weakSorted) {
            if (weakKept.none { iou(it, d) > 0.35f }) weakKept.add(d)
        }
        val crops = mutableListOf<CropBox>()
        fun addCrop(c: CropBox) {
            if (crops.size < 9 && crops.none { cropIou(it, c) > 0.3f }) crops.add(c)
        }
        for (d in weakKept) {
            if (crops.size >= 9) break
            // Toa do 640 -> pixel goc (x theo w, y theo roiH nhu scanSigns).
            val cx = d.x / SIGN_SIZE * w
            val cy = d.y / SIGN_SIZE * roiH
            val dw = d.w / SIGN_SIZE * w
            val dh = d.h / SIGN_SIZE * roiH
            val side = min(max(max(dw, dh) * 3f, w * 0.20f), w.toFloat())
            val x1 = min(max(cx - side / 2, 0f), w - side)
            val y1 = min(max(cy - side / 2, 0f), max(h - side, 0f))
            addCrop(CropBox(x1, y1, x1 + side, y1 + side))
        }
        if (crops.size < 9) {
            val cvBoxes = try {
                cvProposals(bmp)
            } catch (e: Exception) {
                Log.w(TAG, "CV proposal loi, chi dung khung yeu: ${e.message}")
                emptyList()
            }
            for (c in cvBoxes) {
                if (crops.size >= 9) break
                addCrop(c)
            }
        }
        if (crops.isEmpty()) return emptyList()

        val cell = 213
        val inner = 209
        val gridBmp = Bitmap.createBitmap(SIGN_SIZE, SIGN_SIZE, Bitmap.Config.ARGB_8888)
        try {
            val canvas = Canvas(gridBmp)
            canvas.drawColor(Color.rgb(114, 114, 114))
            val paint = Paint(Paint.FILTER_BITMAP_FLAG)
            // Khung cat da kep trong anh, dung de anh xa nguoc; null = o trong.
            val cells = mutableListOf<CropBox?>()
            for ((i, c) in crops.withIndex()) {
                val sx1 = max(c.x1, 0f); val sy1 = max(c.y1, 0f)
                val sx2 = min(c.x2, w.toFloat()); val sy2 = min(c.y2, h.toFloat())
                if (sx2 - sx1 < 10f || sy2 - sy1 < 10f) {
                    cells.add(null)
                    continue
                }
                val gx = (i % 3) * cell + 2
                val gy = (i / 3) * cell + 2
                canvas.drawBitmap(
                    bmp,
                    Rect(sx1.roundToInt(), sy1.roundToInt(), sx2.roundToInt(), sy2.roundToInt()),
                    Rect(gx, gy, gx + inner, gy + inner),
                    paint
                )
                cells.add(CropBox(sx1, sy1, sx2, sy2))
            }
            val (out, anchors) = runModel(session, bitmapToInput(gridBmp, SIGN_SIZE), SIGN_SIZE)
                ?: return emptyList()
            val raw = decode(out, anchors, SIGN_CLASSES, 0.55f, "grid")
                .filter { it.sign != "DenDo" && it.sign != "DenXanh" }
                .toMutableList()
            val result = mutableListOf<Det>()
            for (d in nms(raw)) {
                if (d.conf < (if (isCam(d.sign)) 0.55f else 0.75f)) continue
                val col = (d.x / cell).toInt()
                val row = (d.y / cell).toInt()
                if (col !in 0..2 || row !in 0..2) continue
                val gx = col * cell + 2
                val gy = row * cell + 2
                // Tam phai nam trong o; khung kep theo vien o nhu ban do.
                if (d.x < gx || d.x >= gx + inner || d.y < gy || d.y >= gy + inner) continue
                val crop = cells[row * 3 + col] ?: continue
                val bx1 = crop.x1 + (max(d.x - d.w / 2, gx.toFloat()) - gx) *
                    (crop.x2 - crop.x1) / inner
                val bx2 = crop.x1 + (min(d.x + d.w / 2, (gx + inner).toFloat()) - gx) *
                    (crop.x2 - crop.x1) / inner
                val by1 = crop.y1 + (max(d.y - d.h / 2, gy.toFloat()) - gy) *
                    (crop.y2 - crop.y1) / inner
                val by2 = crop.y1 + (min(d.y + d.h / 2, (gy + inner).toFloat()) - gy) *
                    (crop.y2 - crop.y1) / inner
                result.add(
                    Det(
                        d.sign, d.conf,
                        (bx1 + bx2) / 2 / w * SIGN_SIZE,
                        (by1 + by2) / 2 / roiH * SIGN_SIZE,
                        (bx2 - bx1) / w * SIGN_SIZE,
                        (by2 - by1) / roiH * SIGN_SIZE,
                        "grid"
                    )
                )
            }
            return result
        } finally {
            if (!gridBmp.isRecycled) gridBmp.recycle()
        }
    }

    /**
     * Khung CV re (port proposals() ban do Python, khong OpenCV): phan
     * tich anh thu ~480px ngang, vung tren 68%. Mat na mau do/xanh
     * duong/vang (HSV) + hinh chu nhat canh (Sobel), connected
     * components, loc/cham diem tuong tu ban do (hang so kich thuoc nhan
     * ti le r so voi anh phan tich 960px cua ban do). Tra top 16 khung
     * cat vuong theo pixel goc, diem giam dan.
     */
    private fun cvProposals(bmp: Bitmap): List<CropBox> {
        val w = bmp.width; val h = bmp.height
        val aw = min(360, w)
        val scaleA = aw.toFloat() / w
        val ah = max(1, (h * scaleA).roundToInt())
        val upper = max(1, (ah * 0.68f).toInt())
        // Ti le kich thuoc so voi anh phan tich cua ban do (rong toi 960).
        val r = aw.toFloat() / min(w, 960)
        val scaled = if (aw == w && ah == h) bmp
            else Bitmap.createScaledBitmap(bmp, aw, ah, true)
        try {
            val n = aw * upper
            val pixels = IntArray(n)
            scaled.getPixels(pixels, 0, aw, 0, 0, aw, upper)
            val hue = ShortArray(n) // 0..180 nhu OpenCV
            val sat = ByteArray(n)
            val value = ByteArray(n)
            val gray = ByteArray(n)
            for (i in 0 until n) {
                val p = pixels[i]
                val rr = (p shr 16) and 0xFF
                val gg = (p shr 8) and 0xFF
                val bb = p and 0xFF
                val mx = max(rr, max(gg, bb))
                val mn = min(rr, min(gg, bb))
                val diff = mx - mn
                value[i] = mx.toByte()
                sat[i] = (if (mx == 0) 0 else diff * 255 / mx).toByte()
                var hueDeg = 0f
                if (diff > 0) {
                    hueDeg = when (mx) {
                        rr -> 60f * (((gg - bb).toFloat() / diff) % 6f)
                        gg -> 60f * ((bb - rr).toFloat() / diff + 2f)
                        else -> 60f * ((rr - gg).toFloat() / diff + 4f)
                    }
                    if (hueDeg < 0f) hueDeg += 360f
                }
                hue[i] = (hueDeg / 2f).roundToInt().toShort()
                gray[i] = (0.299f * rr + 0.587f * gg + 0.114f * bb).roundToInt().toByte()
            }
            // Anh tich phan sat de lay trung binh trong khung O(1).
            val satInt = IntArray((aw + 1) * (upper + 1))
            for (y in 0 until upper) {
                var rowSum = 0
                for (x in 0 until aw) {
                    rowSum += sat[y * aw + x].toInt() and 0xFF
                    satInt[(y + 1) * (aw + 1) + x + 1] = satInt[y * (aw + 1) + x + 1] + rowSum
                }
            }
            fun satMean(x: Int, y: Int, bw: Int, bh: Int): Float {
                val x2 = x + bw; val y2 = y + bh
                val sum = satInt[y2 * (aw + 1) + x2] - satInt[y * (aw + 1) + x2] -
                    satInt[y2 * (aw + 1) + x] + satInt[y * (aw + 1) + x]
                return sum.toFloat() / (bw * bh) / 255f
            }

            val mask = BooleanArray(n)
            val tmpA = BooleanArray(n)
            val tmpB = BooleanArray(n)
            val visited = BooleanArray(n)
            val stack = IntArray(n)
            val cands = mutableListOf<CvCand>()

            // Mat na mau bien: do, xanh duong, vang (nguong HSV ban do).
            for (kind in 0..2) {
                for (i in 0 until n) {
                    val hu = hue[i].toInt()
                    val sa = sat[i].toInt() and 0xFF
                    val va = value[i].toInt() and 0xFF
                    mask[i] = when (kind) {
                        0 -> (hu <= 10 || hu >= 170) && sa >= 80 && va >= 50
                        1 -> hu in 95..130 && sa >= 85 && va >= 40
                        else -> hu in 16..38 && sa >= 90 && va >= 70
                    }
                }
                morphClose(mask, tmpA, tmpB, aw, upper)
                val base = if (kind == 2) 1.8f else 2.0f
                components(mask, aw, upper, visited, stack) { x, y, bw, bh, area ->
                    if (bw >= 7f * r && bh >= 7f * r && bw <= 0.30f * aw && bh <= 0.38f * upper) {
                        val aspect = bw.toFloat() / bh
                        if (aspect in 0.45f..2.2f) {
                            val extent = area.toFloat() / (bw * bh)
                            if (extent >= 0.28f) {
                                val sizeScore = 1.2f -
                                    min(abs(ln(max(bw, bh) / (34f * r))), 2.4f) / 2f
                                val aspectScore = 1.0f - min(abs(ln(aspect)), 1.2f)
                                val heightScore = 0.5f * (1f - (y + bh / 2f) / upper)
                                val score = base + extent * 0.7f + sizeScore + aspectScore +
                                    satMean(x, y, bw, bh) + heightScore
                                cands.add(CvCand(x, y, bw, bh, score))
                            }
                        }
                    }
                }
            }

            // Canh: mo 3x3 roi Sobel (thay Canny 60/160 bang nguong giua),
            // gian 3x3 de noi canh, lay khung chu nhat (camera, bien trang).
            val blurred = ByteArray(n)
            for (y in 0 until upper) {
                for (x in 0 until aw) {
                    var sum = 0; var cnt = 0
                    for (dy in -1..1) {
                        val yy = y + dy
                        if (yy !in 0 until upper) continue
                        for (dx in -1..1) {
                            val xx = x + dx
                            if (xx !in 0 until aw) continue
                            sum += gray[yy * aw + xx].toInt() and 0xFF
                            cnt++
                        }
                    }
                    blurred[y * aw + x] = (sum / cnt).toByte()
                }
            }
            mask.fill(false)
            fun gv(x: Int, y: Int): Int = blurred[y * aw + x].toInt() and 0xFF
            for (y in 1 until upper - 1) {
                for (x in 1 until aw - 1) {
                    val gx = -gv(x - 1, y - 1) - 2 * gv(x - 1, y) - gv(x - 1, y + 1) +
                        gv(x + 1, y - 1) + 2 * gv(x + 1, y) + gv(x + 1, y + 1)
                    val gy = -gv(x - 1, y - 1) - 2 * gv(x, y - 1) - gv(x + 1, y - 1) +
                        gv(x - 1, y + 1) + 2 * gv(x, y + 1) + gv(x + 1, y + 1)
                    if (abs(gx) + abs(gy) >= 110) mask[y * aw + x] = true
                }
            }
            morph(mask, tmpB, tmpA, aw, upper, dilate = true)
            components(tmpB, aw, upper, visited, stack) { x, y, bw, bh, area ->
                if (bw >= 14f * r && bh >= 12f * r && bw <= 0.40f * aw &&
                    bh <= 0.50f * upper && 2 * (bw + bh) >= 60f * r
                ) {
                    val aspect = bw.toFloat() / bh
                    if (aspect in 0.35f..3.2f) {
                        val density = area.toFloat() / (bw * bh)
                        if (density in 0.03f..0.45f) {
                            // Do phu canh tren bien khung ~ do chu nhat.
                            var borderEdge = 0; var borderTotal = 0
                            for (xx in x until x + bw) {
                                borderTotal += 2
                                if (tmpB[y * aw + xx]) borderEdge++
                                if (tmpB[(y + bh - 1) * aw + xx]) borderEdge++
                            }
                            for (yy in y + 1 until y + bh - 1) {
                                borderTotal += 2
                                if (tmpB[yy * aw + x]) borderEdge++
                                if (tmpB[yy * aw + x + bw - 1]) borderEdge++
                            }
                            val rect = if (borderTotal > 0 &&
                                borderEdge.toFloat() / borderTotal >= 0.25f
                            ) 1.0f else 0.3f
                            val sizeScore = 1.2f -
                                min(abs(ln(max(bw, bh) / (44f * r))), 2.4f) / 2f +
                                (1.0f - min(abs(ln(aspect)), 1.2f)) +
                                0.5f * (1f - (y + bh / 2f) / upper)
                            val score = 0.6f + rect + sizeScore + min(density * 4f, 0.8f)
                            cands.add(CvCand(x, y, bw, bh, score))
                        }
                    }
                }
            }

            // Khu trung chong lap/phu khung nho > 0.55 nhu ban do, top 16.
            cands.sortByDescending { it.score }
            val kept = mutableListOf<CvCand>()
            for (c in cands) {
                val dup = kept.any { k ->
                    val iw = max(0, min(c.x + c.w, k.x + k.w) - max(c.x, k.x))
                    val ih = max(0, min(c.y + c.h, k.y + k.h) - max(c.y, k.y))
                    iw.toFloat() * ih / min(c.w * c.h, k.w * k.h) > 0.55f
                }
                if (!dup) kept.add(c)
                if (kept.size >= 16) break
            }
            // Khung cat vuong quanh ung vien, doi ve pixel goc.
            return kept.map { c ->
                val cx = c.x + c.w / 2f
                val cy = c.y + c.h / 2f
                val side = min(max(max(c.w, c.h) * 2.1f, 170f * r), aw.toFloat())
                val x1 = min(max(cx - side / 2, 0f), aw - side)
                val y1 = min(max(cy - side / 2, 0f), max(ah - side, 0f))
                CropBox(x1 / scaleA, y1 / scaleA, (x1 + side) / scaleA, (y1 + side) / scaleA)
            }
        } finally {
            if (scaled !== bmp && !scaled.isRecycled) scaled.recycle()
        }
    }

    /** Connected components 8 huong; goi onComp(x, y, w, h, dienTich). */
    private fun components(
        mask: BooleanArray, aw: Int, upper: Int,
        visited: BooleanArray, stack: IntArray,
        onComp: (Int, Int, Int, Int, Int) -> Unit
    ) {
        visited.fill(false)
        for (start in mask.indices) {
            if (!mask[start] || visited[start]) continue
            var sp = 0
            stack[sp++] = start
            visited[start] = true
            var minX = start % aw; var maxX = minX
            var minY = start / aw; var maxY = minY
            var area = 0
            while (sp > 0) {
                val cur = stack[--sp]
                area++
                val cx = cur % aw; val cy = cur / aw
                if (cx < minX) minX = cx
                if (cx > maxX) maxX = cx
                if (cy < minY) minY = cy
                if (cy > maxY) maxY = cy
                for (dy in -1..1) {
                    val ny = cy + dy
                    if (ny !in 0 until upper) continue
                    for (dx in -1..1) {
                        if (dx == 0 && dy == 0) continue
                        val nx = cx + dx
                        if (nx !in 0 until aw) continue
                        val ni = ny * aw + nx
                        if (mask[ni] && !visited[ni]) {
                            visited[ni] = true
                            stack[sp++] = ni
                        }
                    }
                }
            }
            onComp(minX, minY, maxX - minX + 1, maxY - minY + 1, area)
        }
    }

    /** Gian/co 3x3 tach truc (ngang roi doc): src -> dst qua tmp. */
    private fun morph(
        src: BooleanArray, dst: BooleanArray, tmp: BooleanArray,
        aw: Int, upper: Int, dilate: Boolean
    ) {
        for (y in 0 until upper) {
            val row = y * aw
            for (x in 0 until aw) {
                val i = row + x
                tmp[i] = if (dilate) {
                    src[i] || (x > 0 && src[i - 1]) || (x < aw - 1 && src[i + 1])
                } else {
                    src[i] && (x == 0 || src[i - 1]) && (x == aw - 1 || src[i + 1])
                }
            }
        }
        for (y in 0 until upper) {
            val row = y * aw
            for (x in 0 until aw) {
                val i = row + x
                dst[i] = if (dilate) {
                    tmp[i] || (y > 0 && tmp[i - aw]) || (y < upper - 1 && tmp[i + aw])
                } else {
                    tmp[i] && (y == 0 || tmp[i - aw]) && (y == upper - 1 || tmp[i + aw])
                }
            }
        }
    }

    /** Dong (close) 3x3 tai cho tren mask: gian roi co. */
    private fun morphClose(
        mask: BooleanArray, tmpA: BooleanArray, tmpB: BooleanArray, aw: Int, upper: Int
    ) {
        morph(mask, tmpB, tmpA, aw, upper, dilate = true)
        morph(tmpB, mask, tmpA, aw, upper, dilate = false)
    }

    private fun scanVehicle(bmp: Bitmap): JSObject? {
        val session = vehSession ?: return null
        val w = bmp.width; val h = bmp.height
        val (input, scale, origin) = letterbox(bmp, 0, 0, w, h, VEH_SIZE)
        val (out, anchors) = runModel(session, input, VEH_SIZE) ?: return null
        var bestObj: JSObject? = null
        var bestWf = 0f
        for (a in 0 until anchors) {
            var best = 0f; var bestCls = -1
            var idx = 4 * anchors + a
            for (k in 0 until 80) {
                val sc = out.get(idx)
                if (sc > best) { best = sc; bestCls = k }
                idx += anchors
            }
            if (best < 0.4f || bestCls !in VEH_CLASSES) continue
            val cx = ((out.get(a) - origin.first) / scale) / w
            val bottom = ((out.get(anchors + a) + out.get(3 * anchors + a) / 2f - origin.second) / scale) / h
            val wf = (out.get(2 * anchors + a) / scale) / w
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

    /**
     * Khu trung cung bien chat hon ban cu (IoU 0.45 de lot khung trung
     * lech vi tri giua cac nguon/o luoi): IoU > 0.30 hoac khung nho bi
     * phu > 0.6 (containment) thi bo khung conf thap hon.
     */
    private fun nms(dets: List<Det>): List<Det> {
        val sorted = dets.sortedByDescending { it.conf }
        val kept = mutableListOf<Det>()
        for (d in sorted) {
            val dup = kept.any { k ->
                if (k.sign != d.sign) false else {
                    val inter = interArea(k, d)
                    inter / (k.w * k.h + d.w * d.h - inter + 1e-9f) > 0.30f ||
                        inter / (min(k.w * k.h, d.w * d.h) + 1e-9f) > 0.6f
                }
            }
            if (!dup) kept.add(d)
        }
        return kept
    }
}
