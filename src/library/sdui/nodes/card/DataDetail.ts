import type { NodeProps } from '../../types';

/** Opens a data card's page, its `viewPath` (e.g. the Heart page). A card without one has no arrow. */
export function openDataDetail(context: NodeProps['context'], title: string, viewPath?: string, card?: unknown) {
  if (!viewPath) return;
  context.dispatch({ type: 'OpenCustomView', viewUrl: viewPath, params: { title, card } });
}
