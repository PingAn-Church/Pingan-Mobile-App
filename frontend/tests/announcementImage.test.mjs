import test from "node:test";
import assert from "node:assert/strict";
import { fittedImageFrame, naturalSizeFromLoadEvent } from "../src/utils/imageNaturalSize.js";

const nativeLoad = (width, height) => ({ nativeEvent: { source: { width, height } } });

test("cold and warm announcement loads use the same wide frame", () => {
  const poster = nativeLoad(1500, 500);
  const placeholder = nativeLoad(1, 1);
  const frameAfter = (events) => {
    let ratio = 16 / 9;
    for (const event of events) {
      const size = naturalSizeFromLoadEvent(event);
      if (size) ratio = size.width / size.height;
    }
    return fittedImageFrame(ratio, 360, 440);
  };
  assert.equal(naturalSizeFromLoadEvent(placeholder), null);
  assert.deepEqual(frameAfter([placeholder, poster]), { width: 360, height: 120 });
  assert.deepEqual(frameAfter([poster, placeholder]), frameAfter([poster]));
});

test("real square pictures and web image dimensions remain valid", () => {
  assert.deepEqual(naturalSizeFromLoadEvent(nativeLoad(800, 800)), { width: 800, height: 800 });
  assert.deepEqual(naturalSizeFromLoadEvent({
    nativeEvent: { target: { naturalWidth: 900, naturalHeight: 450 } },
  }), { width: 900, height: 450 });
  assert.equal(naturalSizeFromLoadEvent(nativeLoad(0, 0)), null);
  assert.equal(naturalSizeFromLoadEvent(nativeLoad(Infinity, 400)), null);
});

test("tall announcement frames shrink in both dimensions to avoid side bars", () => {
  assert.deepEqual(fittedImageFrame(0.5, 360, 440), { width: 220, height: 440 });
  assert.deepEqual(fittedImageFrame(1, 360, 440), { width: 360, height: 360 });
});
