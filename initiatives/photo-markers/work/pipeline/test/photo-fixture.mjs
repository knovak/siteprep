import jpeg from "jpeg-js";
import { writeMetadata } from "../metadata.mjs";

// Only synthetic pixels and metadata. No photos from a real camera or user.
export function photo({ timestamp, xmp, iptc, gps } = {}) {
  let image = jpeg.encode({ width: 1, height: 1, data: Buffer.from([0, 0, 0, 255]) }).data;
  if (timestamp) image = Buffer.from(writeMetadata(image, timestamp));
  function segment(marker, bytes) {
    const n = bytes.length + 2;
    image = Buffer.concat([image.subarray(0, 2), Buffer.from([255, marker, n >> 8, n & 255]), bytes, image.subarray(2)]);
  }
  if (xmp) segment(225, Buffer.from('http://ns.adobe.com/xap/1.0/\0<x:xmpmeta xmlns:x="adobe:ns:meta/">' +
    '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description ' +
    'xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/" xmlns:exif="http://ns.adobe.com/exif/1.0/" ' +
    'xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:Iptc4xmpCore="http://iptc.org/std/Iptc4xmpCore/1.0/xmlns/" ' +
    xmp + '/></rdf:RDF></x:xmpmeta>'));
  if (iptc) {
    const fields = Object.entries(iptc).map(([tag, text]) => Buffer.concat([
      Buffer.from([28, 2, Number(tag), 0, text.length]), Buffer.from(text),
    ]));
    const data = Buffer.concat(fields);
    segment(237, Buffer.concat([Buffer.from("Photoshop 3.0\0" + "8BIM\x04\x04\0\0"),
      Buffer.from([0, 0, 0, data.length]), data]));
  }
  if (gps) {
    // TIFF header, IFD0 GPS pointer, four GPS entries and two rational triples.
    const tiff = Buffer.alloc(128);
    tiff.write("II");
    tiff.writeUInt16LE(42, 2);
    tiff.writeUInt32LE(8, 4);
    tiff.writeUInt16LE(1, 8);
    function entry(at, tag, type, count, value) {
      tiff.writeUInt16LE(tag, at);
      tiff.writeUInt16LE(type, at + 2);
      tiff.writeUInt32LE(count, at + 4);
      tiff.writeUInt32LE(value, at + 8);
    }
    entry(10, 0x8825, 4, 1, 26);
    tiff.writeUInt16LE(4, 26);
    gps.forEach(([ref, degrees, minutes, seconds], i) => {
      const start = 80 + 24 * i;
      entry(28 + i * 24, 1 + 2 * i, 2, 2, ref.charCodeAt(0));
      entry(40 + i * 24, 2 + 2 * i, 5, 3, start);
      [degrees, minutes, seconds].forEach((part, j) => {
        tiff.writeUInt32LE(part, start + 8 * j);
        tiff.writeUInt32LE(1, start + 8 * j + 4);
      });
    });
    segment(225, Buffer.concat([Buffer.from("Exif\0\0"), tiff]));
  }
  return image;
}
