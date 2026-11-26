// Person cut-out masks and face positions with the Mac's own Vision framework (nothing to install).
//   swift scripts/mac_vision_cutout.swift <video> <mask folder> <face json>
// Writes one grey PNG mask per frame (white = the person) to <mask folder>/m_00000.png ...,
// and the face as [seconds, centre x, centre y, face width] in px on 1080 x 1920, 10 times a second.
// Then join the masks with the video into a see-through .webm with ffmpeg (alphamerge, bt709, see EDITOR_RULES.md).
import AVFoundation
import CoreImage
import Foundation
import ImageIO
import UniformTypeIdentifiers
import Vision

let args = CommandLine.arguments
guard args.count >= 4 else {
  print("usage: swift mac_vision_cutout.swift <video> <mask folder> <face json>")
  exit(1)
}
let url = URL(fileURLWithPath: args[1])
let outDir = URL(fileURLWithPath: args[2])
try? FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)

let asset = AVURLAsset(url: url)
let sem = DispatchSemaphore(value: 0)
var track: AVAssetTrack?
Task {
  track = try? await asset.loadTracks(withMediaType: .video).first
  sem.signal()
}
sem.wait()
guard let track else {
  print("no video track")
  exit(1)
}
let reader = try AVAssetReader(asset: asset)
let output = AVAssetReaderTrackOutput(track: track, outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA])
reader.add(output)
reader.startReading()

let ctx = CIContext()
let seg = VNGeneratePersonSegmentationRequest()
seg.qualityLevel = .accurate
seg.outputPixelFormat = kCVPixelFormatType_OneComponent8
var faces: [[Double]] = []
var i = 0
var nextFaceT = 0.0
while let sample = output.copyNextSampleBuffer(), let buf = CMSampleBufferGetImageBuffer(sample) {
  let t = CMSampleBufferGetPresentationTimeStamp(sample).seconds
  let w = CVPixelBufferGetWidth(buf), h = CVPixelBufferGetHeight(buf)
  let handler = VNImageRequestHandler(cvPixelBuffer: buf, options: [:])
  let face = VNDetectFaceRectanglesRequest()
  let wantFace = t + 1e-6 >= nextFaceT
  try handler.perform(wantFace ? [seg, face] : [seg])
  if let mask = seg.results?.first?.pixelBuffer {
    var img = CIImage(cvPixelBuffer: mask)
    img = img.transformed(by: CGAffineTransform(scaleX: CGFloat(w) / img.extent.width, y: CGFloat(h) / img.extent.height))
    if let cg = ctx.createCGImage(img, from: CGRect(x: 0, y: 0, width: w, height: h), format: .L8, colorSpace: CGColorSpaceCreateDeviceGray()) {
      let file = outDir.appendingPathComponent(String(format: "m_%05d.png", i))
      if let dest = CGImageDestinationCreateWithURL(file as CFURL, UTType.png.identifier as CFString, 1, nil) {
        CGImageDestinationAddImage(dest, cg, nil)
        CGImageDestinationFinalize(dest)
      }
    }
  }
  if wantFace {
    nextFaceT += 0.1
    // Biggest face; Vision's box starts at the bottom left, the editor's at the top left (1080 x 1920 page).
    if let f = face.results?.max(by: { $0.boundingBox.width < $1.boundingBox.width }) {
      let b = f.boundingBox
      faces.append([(t * 10).rounded() / 10, ((b.midX) * 1080).rounded(), ((1 - b.midY) * 1920).rounded(), (b.width * 1080 * 1.25).rounded()])
    }
  }
  i += 1
}
let data = try JSONSerialization.data(withJSONObject: faces)
try data.write(to: URL(fileURLWithPath: args[3]))
print("frames \(i), faces \(faces.count)")
