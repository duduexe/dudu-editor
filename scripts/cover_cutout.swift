// Cuts the person out of one picture with the Mac's own Vision framework (free, nothing to install).
//   swift scripts/cover_cutout.swift <picture> <out.png>
// Writes a PNG of the same size with a see-through background (white of the mask = the person).
// Used by the cover editor (editor/server/cover.ts) for the outline around the person and a new background.
// Person segmentation first; when it finds no person, the main subject (foreground instance mask) instead.
import CoreImage
import Foundation
import ImageIO
import UniformTypeIdentifiers
import Vision

let args = CommandLine.arguments
guard args.count >= 3 else {
  print("usage: swift cover_cutout.swift <picture> <out.png>")
  exit(1)
}
let inURL = URL(fileURLWithPath: args[1])
let outURL = URL(fileURLWithPath: args[2])
guard let src = CGImageSourceCreateWithURL(inURL as CFURL, nil), let cg = CGImageSourceCreateImageAtIndex(src, 0, nil) else {
  print("cannot read the picture")
  exit(1)
}
let image = CIImage(cgImage: cg)
let ctx = CIContext()
let handler = VNImageRequestHandler(cgImage: cg, options: [:])

// Share of white in a mask (0 to 1), to know whether a person was found.
func coverage(_ mask: CIImage) -> Double {
  let avg = CIFilter(name: "CIAreaAverage", parameters: [kCIInputImageKey: mask, kCIInputExtentKey: CIVector(cgRect: mask.extent)])!.outputImage!
  var px = [UInt8](repeating: 0, count: 4)
  ctx.render(avg, toBitmap: &px, rowBytes: 4, bounds: CGRect(x: 0, y: 0, width: 1, height: 1), format: .RGBA8, colorSpace: nil)
  return Double(px[0]) / 255
}

var mask: CIImage?
let person = VNGeneratePersonSegmentationRequest()
person.qualityLevel = .accurate
person.outputPixelFormat = kCVPixelFormatType_OneComponent8
try? handler.perform([person])
if let buf = person.results?.first?.pixelBuffer {
  let m = CIImage(cvPixelBuffer: buf)
  let scaled = m.transformed(by: CGAffineTransform(scaleX: image.extent.width / m.extent.width, y: image.extent.height / m.extent.height))
  if coverage(scaled) > 0.01 { mask = scaled }
}
if mask == nil {
  let fg = VNGenerateForegroundInstanceMaskRequest()
  try? handler.perform([fg])
  if let obs = fg.results?.first, let buf = try? obs.generateScaledMaskForImage(forInstances: obs.allInstances, from: handler) {
    mask = CIImage(cvPixelBuffer: buf)
  }
}
guard let mask else {
  print("no person found in the picture")
  exit(2)
}
let clear = CIImage(color: .clear).cropped(to: image.extent)
let out = image.applyingFilter("CIBlendWithMask", parameters: [kCIInputBackgroundImageKey: clear, kCIInputMaskImageKey: mask]).cropped(to: image.extent)
guard let cs = CGColorSpace(name: CGColorSpace.sRGB) else { exit(1) }
do {
  try ctx.writePNGRepresentation(of: out, to: outURL, format: .RGBA8, colorSpace: cs)
} catch {
  print("cannot write \(outURL.path): \(error)")
  exit(1)
}
print("ok")
