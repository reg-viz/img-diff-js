import fs from "node:fs";
import path from "node:path";
import * as rimraf from "rimraf";
import { PNG } from "pngjs";
import { imgDiff, registerDecoder } from "./";

test("compare with 2 png files", async () => {
  const diffFilename = path.resolve(__dirname, "../test-images/diff_generated.png");
  rimraf.sync(diffFilename);
  await imgDiff({
    actualFilename: path.resolve(__dirname, "../test-images/actual.png"),
    expectedFilename: path.resolve(__dirname, "../test-images/expected.png"),
  });
  expect(() => fs.statSync(path.resolve(__dirname, "../test-images/diff_generated.png"))).toThrowError();
  const { imagesAreSame } = await imgDiff({
    diffFilename,
    actualFilename: path.resolve(__dirname, "../test-images/actual.png"),
    expectedFilename: path.resolve(__dirname, "../test-images/expected.png"),
  });
  expect(imagesAreSame).toBe(false);
  expect(fs.statSync(path.resolve(__dirname, "../test-images/diff_generated.png"))).toBeTruthy();
});

test("compare with 2 same files", async () => {
  const { imagesAreSame } = await imgDiff({
    actualFilename: path.resolve(__dirname, "../test-images/expected.png"),
    expectedFilename: path.resolve(__dirname, "../test-images/expected.png"),
  });
  expect(imagesAreSame).toBe(true);
});

test("compare with 2 files whose dimension are different", async () => {
  const diffFilename = path.resolve(__dirname, "../test-images/diff_generated.wide.png");
  rimraf.sync(diffFilename);
  await imgDiff({
    diffFilename,
    actualFilename: path.resolve(__dirname, "../test-images/actual_wide.png"),
    expectedFilename: path.resolve(__dirname, "../test-images/expected.png"),
  });
  expect(fs.statSync(path.resolve(__dirname, "../test-images/diff_generated.wide.png"))).toBeTruthy();
});

test("compare with 2 jpeg files", async () => {
  const diffFilename = path.resolve(__dirname, "../test-images/diff_generated.tiff.png");
  rimraf.sync(diffFilename);
  await imgDiff({
    diffFilename,
    actualFilename: path.resolve(__dirname, "../test-images/actual.tiff"),
    expectedFilename: path.resolve(__dirname, "../test-images/expected.tiff"),
  });
  expect(fs.statSync(path.resolve(__dirname, "../test-images/diff_generated.tiff.png"))).toBeTruthy();
});

test("compare with 2 jpeg files", async () => {
  const diffFilename = path.resolve(__dirname, "../test-images/diff_generated.jpg.png");
  rimraf.sync(diffFilename);
  await imgDiff({
    diffFilename,
    actualFilename: path.resolve(__dirname, "../test-images/actual.jpg"),
    expectedFilename: path.resolve(__dirname, "../test-images/expected.jpg"),
  });
  expect(fs.statSync(path.resolve(__dirname, "../test-images/diff_generated.jpg.png"))).toBeTruthy();
});

describe("threshold pattern", () => {
  test("no option object", async () => {
    const result = await imgDiff({
      actualFilename: path.resolve(__dirname, "../test-images/actual.png"),
      expectedFilename: path.resolve(__dirname, "../test-images/expected.png"),
    });
    expect(result.imagesAreSame).toBeFalsy();
  });

  test("threshold is undefined", async () => {
    const result = await imgDiff({
      actualFilename: path.resolve(__dirname, "../test-images/actual.png"),
      expectedFilename: path.resolve(__dirname, "../test-images/expected.png"),
      options: {},
    });
    expect(result.imagesAreSame).toBeFalsy();
  });

  test("set threshold explicitly", async () => {
    const result = await imgDiff({
      actualFilename: path.resolve(__dirname, "../test-images/actual.png"),
      expectedFilename: path.resolve(__dirname, "../test-images/expected.png"),
      options: {
        threshold: 1.0,
      },
    });
    expect(result.imagesAreSame).toBeTruthy();
  });
});

describe("percentage", () => {
  test("returns 0 when images are identical", async () => {
    const result = await imgDiff({
      actualFilename: path.resolve(__dirname, "../test-images/expected.png"),
      expectedFilename: path.resolve(__dirname, "../test-images/expected.png"),
    });
    expect(result.percentage).toBe(0);
  });

  test("returns normalized difference between 0 and 1 when images partially differ", async () => {
    const result = await imgDiff({
      actualFilename: path.resolve(__dirname, "../test-images/actual.png"),
      expectedFilename: path.resolve(__dirname, "../test-images/expected.png"),
    });
    expect(result.percentage).toBe(result.diffCount / (result.width * result.height));
    expect(result.percentage).toBeGreaterThan(0);
    expect(result.percentage).toBeLessThan(1);
  });

  test("returns 1 when every pixel is different", async () => {
    const blackFile = path.resolve(__dirname, "../test-images/black_generated.png");
    const whiteFile = path.resolve(__dirname, "../test-images/white_generated.png");
    const blackPng = new PNG({ width: 2, height: 2 });
    const whitePng = new PNG({ width: 2, height: 2 });
    for (let i = 0; i < 2 * 2 * 4; i += 4) {
      blackPng.data[i] = 0;
      blackPng.data[i + 1] = 0;
      blackPng.data[i + 2] = 0;
      blackPng.data[i + 3] = 255;
      whitePng.data[i] = 255;
      whitePng.data[i + 1] = 255;
      whitePng.data[i + 2] = 255;
      whitePng.data[i + 3] = 255;
    }
    fs.writeFileSync(blackFile, PNG.sync.write(blackPng));
    fs.writeFileSync(whiteFile, PNG.sync.write(whitePng));

    try {
      const result = await imgDiff({
        actualFilename: blackFile,
        expectedFilename: whiteFile,
      });
      expect(result.diffCount).toBe(4);
      expect(result.percentage).toBe(1);
    } finally {
      rimraf.sync(blackFile);
      rimraf.sync(whiteFile);
    }
  });

  test("calculates percentage against expanded dimensions when image sizes differ", async () => {
    const narrowFile = path.resolve(__dirname, "../test-images/narrow_generated.png");
    const fullFile = path.resolve(__dirname, "../test-images/full_generated.png");
    const narrowPng = new PNG({ width: 1, height: 2 });
    const fullPng = new PNG({ width: 2, height: 2 });
    for (let i = 0; i < narrowPng.data.length; i += 4) {
      narrowPng.data[i + 3] = 255;
    }
    for (let i = 0; i < fullPng.data.length; i += 4) {
      fullPng.data[i + 3] = 255;
    }
    fs.writeFileSync(narrowFile, PNG.sync.write(narrowPng));
    fs.writeFileSync(fullFile, PNG.sync.write(fullPng));

    try {
      const result = await imgDiff({
        actualFilename: narrowFile,
        expectedFilename: fullFile,
      });
      expect(result.width).toBe(2);
      expect(result.height).toBe(2);
      expect(result.diffCount).toBe(2);
      expect(result.percentage).toBe(0.5);
    } finally {
      rimraf.sync(narrowFile);
      rimraf.sync(fullFile);
    }
  });

  test("returns 0 for 0x0 images", async () => {
    registerDecoder(["empty"], async () => ({
      width: 0,
      height: 0,
      data: new Uint8Array(0),
    }));
    const result = await imgDiff({
      actualFilename: "a.empty",
      expectedFilename: "b.empty",
    });
    expect(result.diffCount).toBe(0);
    expect(result.percentage).toBe(0);
  });
});
