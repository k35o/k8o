import { useEffect, useEffectEvent } from 'react';

import { subscribeWater } from './water-loop';
import type { WaterListener } from './water-loop';

export const useWater = (listener: WaterListener): void => {
  const onWater = useEffectEvent(listener);
  useEffect(() => subscribeWater((water, ms) => onWater(water, ms)), []);
};
