import { loadMeaningModel } from "@utils";
import { readMeaningModel } from "../fixtures/meaning";

describe("loadMeaningModel", () => {
  const read = window.menuAPI.readMeaningModel as jest.Mock;
  afterEach(() => read.mockReset());

  it("reads the story's model once, and the default for an unknown id", async () => {
    read.mockResolvedValue(readMeaningModel());
    const loaded = await loadMeaningModel("no-such-model");
    expect(read).toHaveBeenCalledWith("potion-base-8M");
    expect(loaded.model.similarity("head north", ["go north"])[0]).toBeGreaterThan(0.5);
    expect(loaded.base64()).toBe(Buffer.from(loaded.bytes).toString("base64"));
    expect(await loadMeaningModel()).toBe(loaded);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("reads a model again once a read failed, as a fetch on the web can", async () => {
    read.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(null);
    expect(await loadMeaningModel("mdbr-leaf-mt")).toBeNull();
    expect(await loadMeaningModel("mdbr-leaf-mt")).toBeNull();
    expect(read).toHaveBeenCalledTimes(2);
  });
});
