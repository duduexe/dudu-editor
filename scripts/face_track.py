import cv2, json, sys, subprocess, os, tempfile, glob
src, out = sys.argv[1], sys.argv[2]
fps = 10
d = tempfile.mkdtemp()
subprocess.run(["ffmpeg","-v","error","-y","-i",src,"-vf",f"fps={fps},scale=540:-1",f"{d}/f_%04d.png"],check=True)
cas = cv2.CascadeClassifier(cv2.data.haarcascades+"haarcascade_frontalface_default.xml")
res=[]
for i,f in enumerate(sorted(glob.glob(d+"/f_*.png"))):
    g=cv2.cvtColor(cv2.imread(f),cv2.COLOR_BGR2GRAY)
    faces=cas.detectMultiScale(g,1.1,5,minSize=(80,80))
    if len(faces):
        x,y,w,h=max(faces,key=lambda r:r[2]*r[3]); k=2  # back to 1080 wide
        res.append({"t":round(i/fps,2),"x":int(x*k),"y":int(y*k),"w":int(w*k),"h":int(h*k)})
    else: res.append({"t":round(i/fps,2)})
json.dump(res,open(out,"w"))
for r in res: print(r)
