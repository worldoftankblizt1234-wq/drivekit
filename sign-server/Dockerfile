FROM python:3.11-slim
WORKDIR /app
RUN pip install --no-cache-dir onnxruntime==1.20.1 pillow numpy
# Model v4 (19.2MB) fetched at build time from the existing model host.
ADD https://birthday-maps.worldoftankblizt1234.workers.dev/api/graph/sign107-camera-merged-v4-fp16.onnx /app/model.onnx
COPY server.py /app/server.py
ENV PORT=7860 ORT_THREADS=1
EXPOSE 7860
CMD ["python", "server.py"]
