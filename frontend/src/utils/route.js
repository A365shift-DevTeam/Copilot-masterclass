import { HOME_URL } from '../data/content.js'

// True in the courses site's build, set by courses/vite.config.js.
export const IS_COURSES = import.meta.env.VITE_SITE === 'courses'

// Where the home page and the admin's forms (/{slug}) live, seen from this site.
export const HOME = IS_COURSES ? HOME_URL : '/'

// The #sections live on the home page, so from the courses site their links go to it. A bare '#' is a placeholder.
export const sectionHref = (href) => (IS_COURSES && /^#./.test(href ?? '') ? HOME + href : href)
