// src/shared/ui/Container/model/types.ts

import type { HTMLAttributes } from 'react';

/**
 * Размер контейнера
 * @sm - Small (640px)
 * @md - Medium (768px)
 * @lg - Large (1024px)
 * @xl - Extra large (1280px)
 * @full - Full width (100%)
 */
export type ContainerSize = 'sm' | 'md' | 'lg' | 'xl' | 'full';

/**
 * Padding контейнера
 */
export type ContainerPadding = 'none' | 'sm' | 'md' | 'lg' | 'xl';

/**
 * Props owned by Container (not inherited from HTML element).
 * Single source of truth for Container, useContainer and ContainerProps.
 */
export interface ContainerOwnProps {
  /** Размер контейнера (max-width); игнорируется при `fullWidth` */
  size?: ContainerSize;

  /** Центрировать контент (margin-left/right: auto) */
  centered?: boolean;

  /** Кастомный класс (передаётся в DOM как есть) */
  className?: string;

  /** Полная ширина: max-width 100%, size игнорируется; padding сохраняется */
  fullWidth?: boolean;

  /** Горизонтальный padding (не зависит от `fullWidth`) */
  padding?: ContainerPadding;
}

/**
 * Props для компонента Container (div-совместимый публичный тип).
 */
export interface ContainerProps extends HTMLAttributes<HTMLDivElement>, ContainerOwnProps {}

/**
 * Props for the useContainer hook (same shape as ContainerOwnProps).
 */
export type ContainerHookProps = ContainerOwnProps;

/**
 * Return type for the useContainer hook.
 */
export interface UseContainerReturn {
  /** Resolved CSS-module className string (includes user className) */
  containerClassName: string;
  /** Data attributes to spread on the element */
  dataAttrs: Record<string, string>;
  /**
   * Kept for backward compatibility. Layout is driven by CSS-module classes
   * and `--container-*` theme tokens, so the hook returns an empty object.
   */
  style: React.CSSProperties & Record<string, string>;
}

/**
 * Generic polymorphic props type for the `component` prop pattern.
 * Allows Container to render as any HTML element or React component
 * while preserving type safety.
 *
 * @template C - The element type to render as (defaults to 'div')
 * @template P - Props owned by the component (take priority over element props)
 */
export type PolymorphicProps<C extends React.ElementType, P = Record<string, never>> = {
  component?: C;
} & Omit<React.ComponentPropsWithoutRef<C>, keyof P> &
  P;
