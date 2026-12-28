// /courses: the second page, rendered by App.jsx from the same bundle (vite.config.js writes its index.html).
export const COURSES_URL = '/courses/'
export const IS_COURSES = /^\/courses\/?$/.test(window.location.pathname)

// The #sections live on the home page, so from /courses their links go back to it. A bare '#' is a placeholder.
export const sectionHref = (href) => (IS_COURSES && /^#./.test(href ?? '') ? `/${href}` : href)
