import { useEffect, useLayoutEffect } from 'react';

/**
 * `useLayoutEffect` на клиенте и `useEffect` при SSR, чтобы не получать
 * предупреждение о layout-эффекте на сервере.
 */
export const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

export default useIsomorphicLayoutEffect;
