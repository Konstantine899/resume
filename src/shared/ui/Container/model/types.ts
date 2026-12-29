// src/shared/ui/Container/model/types.ts

import type { ComponentPropsWithoutRef, ComponentRef, ElementType, ForwardedRef } from 'react';
import type { CONTAINER_VALID_PADDING, CONTAINER_VALID_SIZES } from './constants';

/**
 * Размер контейнера
 * @sm - Small (640px)
 * @md - Medium (768px)
 * @lg - Large (1024px)
 * @xl - Extra large (1280px)
 * @full - Full width (100%)
 */
export type ContainerSize = (typeof CONTAINER_VALID_SIZES)[number];

/**
 * Padding контейнера
 */
export type ContainerPadding = (typeof CONTAINER_VALID_PADDING)[number];

/**
 * Data attributes emitted by Container and useContainer (`data-size`, `data-padding`).
 */
export interface ContainerDataAttributes {
  'data-size': ContainerSize;
  'data-padding': ContainerPadding;
}

/**
 * Props owned by Container (not inherited from HTML element).
 * Single source of truth for Container, useContainer and ContainerProps.
 */
export interface ContainerOwnProps {
  /** Размер контейнера (max-width); при `fullWidth` класс max-width пропускается, но `data-size` по-прежнему содержит вычисленный размер */
  size?: ContainerSize;

  /** Центрировать контент (margin-left/right: auto) */
  centered?: boolean;

  /** Кастомный класс (передаётся в DOM как есть) */
  className?: string;

  /** Полная ширина: max-width 100%, класс max-width для `size` пропускается (`data-size` сохраняется); padding сохраняется */
  fullWidth?: boolean;

  /** Горизонтальный padding (не зависит от `fullWidth`) */
  padding?: ContainerPadding;
}

/**
 * Props for the useContainer hook (same shape as ContainerOwnProps).
 */
export type ContainerHookProps = ContainerOwnProps;

/**
 * Return type for the useContainer hook.
 *
 * The hook resolves logical values only (FSD: `lib` must not import `ui`).
 * CSS-module class resolution stays in the `ui` layer.
 *
 * @remarks
 * The return shape is logical (`resolvedSize`, `resolvedPadding`, `dataAttrs`).
 * The hook no longer returns `containerClassName` or `style`;
 * `CONTAINER_CONSTANTS.MAX_WIDTH`/`PADDING` were removed in favor of
 * `VALID_*`/`DEFAULT_*` constants and `_theme.scss` tokens.
 */
export interface UseContainerReturn {
  /** Resolved size after validation/fallback */
  resolvedSize: ContainerSize;
  /** Resolved padding after validation/fallback */
  resolvedPadding: ContainerPadding;
  /** Whether horizontal centering should be applied */
  centered: boolean;
  /** Whether full-width mode is enabled (size class is skipped) */
  fullWidth: boolean;
  /** Raw user className pass-through */
  className: string;
  /** Data attributes to spread on the element */
  dataAttrs: ContainerDataAttributes;
}

/**
 * Generic polymorphic props type for the `component` prop pattern.
 * Allows Container to render as any HTML element or React component
 * while preserving type safety.
 *
 * @template C - The element type to render as (defaults to 'div')
 * @template P - Props owned by the component (take priority over element props)
 */
export type PolymorphicProps<C extends ElementType, P = Record<never, never>> = {
  component?: C;
} & Omit<ComponentPropsWithoutRef<C>, keyof P> &
  P;

/**
 * Public props for the polymorphic Container component, including the
 * element-specific ref type.
 *
 * @template C - The element type to render as (defaults to 'div')
 */
export type ContainerProps<C extends ElementType = 'div'> = PolymorphicProps<
  C,
  ContainerOwnProps
> & { ref?: ForwardedRef<ComponentRef<C>> };
