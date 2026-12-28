// src/shared/ui/Container/index.ts

export type {
  ContainerDataAttributes,
  ContainerHookProps,
  ContainerOwnProps,
  ContainerPadding,
  ContainerProps,
  ContainerSize,
  PolymorphicProps,
  UseContainerReturn,
} from './model/types';
export { CONTAINER_CONSTANTS } from './model/constants';
export { Container } from './ui/Container';
export { useContainer } from './lib/hooks/useContainer';
export { validateContainerProps } from './lib/utils/validateContainerProps';
