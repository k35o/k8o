import { spyOn } from 'storybook/test';

let heldFrames = new Map<number, FrameRequestCallback>();

// フレームごとに描き足す一覧で、フレームを止めて Story の手で 1 つずつ進める。beforeEach に渡す
export const holdFrames = (): (() => void) => {
  let lastId = 0;
  heldFrames = new Map();
  const request = spyOn(window, 'requestAnimationFrame').mockImplementation(
    (callback) => {
      lastId += 1;
      heldFrames.set(lastId, callback);
      return lastId;
    },
  );
  const cancel = spyOn(window, 'cancelAnimationFrame').mockImplementation(
    (id) => {
      heldFrames.delete(id);
    },
  );
  return () => {
    request.mockRestore();
    cancel.mockRestore();
  };
};

export const advanceFrame = (): void => {
  const callbacks = [...heldFrames.values()];
  heldFrames = new Map();
  for (const callback of callbacks) {
    callback(performance.now());
  }
};
