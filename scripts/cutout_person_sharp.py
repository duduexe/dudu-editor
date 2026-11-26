# Person cut-out with Robust Video Matting (ONNX, CPU): writes RGBA PNG frames.
import sys, subprocess, numpy as np, onnxruntime as ort
from PIL import Image
src, model, outdir = sys.argv[1:4]
W, H = 1080, 1920
sess = ort.InferenceSession(model, providers=['CPUExecutionProvider'])
proc = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', src, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
rec = [np.zeros([1, 1, 1, 1], np.float32)] * 4
ratio = np.array([0.5], np.float32)
i = 0
while True:
    buf = proc.stdout.read(W * H * 3)
    if len(buf) < W * H * 3: break
    rgb = np.frombuffer(buf, np.uint8).reshape(H, W, 3)
    x = (rgb.astype(np.float32) / 255).transpose(2, 0, 1)[None]
    fgr, pha, *rec = sess.run(None, {'src': x, 'r1i': rec[0], 'r2i': rec[1], 'r3i': rec[2], 'r4i': rec[3], 'downsample_ratio': ratio})
    a = (np.clip((pha[0, 0] - 0.12) / 0.5, 0, 1) * 255).astype(np.uint8)
    Image.fromarray(np.dstack([rgb, a]), 'RGBA').save(f'{outdir}/f{i:04d}.png', compress_level=1)
    i += 1
print('frames', i)
