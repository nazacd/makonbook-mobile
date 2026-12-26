import { router, type Href } from 'expo-router';

const path = (href: Href) => (typeof href === 'object' ? href.pathname : String(href));
const PAGES = ['/parent', '/parent/grades', '/parent/diary', '/parent/teachers'];

/**
 * Opens what a notification or a line of the news is about. One of the four
 * pages is shown as itself, under its word in the bar: what lay over the
 * pages closes first, so there are never two of them on top of each other.
 */
export function openForParent(href: Href) {
  if (!PAGES.includes(path(href))) return router.push(href);
  if (router.canDismiss()) router.dismissAll();
  router.navigate(href);
}
