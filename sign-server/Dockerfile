FROM python:3.11-slim
WORKDIR /app
RUN pip install --no-cache-dir onnxruntime==1.20.1 pillow numpy
# Model sign108 CCTV (108 classes) fetched at build time from the model host.
ADD https://dk-model-duongviet.pages.dev/sign108-cctv-trial-2-fp16.onnx /app/model.onnx
COPY server.py /app/server.py
ENV PORT=7860 ORT_THREADS=1
EXPOSE 7860
CMD ["python", "server.py"]
