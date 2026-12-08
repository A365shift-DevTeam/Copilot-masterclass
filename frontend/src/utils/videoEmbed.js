// A pricing card's preview link (set in the admin) as a player URL: YouTube and Vimeo
// play in their own player; null means play it as a video file.
const ytId = (link) => link.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/)?.[1]
const vimeoId = (link) => link.match(/vimeo\.com\/(?:video\/)?(\d+)/)?.[1]

export function embedUrl(link) {
  if (ytId(link)) return `https://www.youtube-nocookie.com/embed/${ytId(link)}?autoplay=1&rel=0`
  return vimeoId(link) ? `https://player.vimeo.com/video/${vimeoId(link)}?autoplay=1` : null
}

// Still shown while the player loads (YouTube only; Vimeo needs an API call for one).
export const posterUrl = (link) => (ytId(link) ? `https://i.ytimg.com/vi/${ytId(link)}/hqdefault.jpg` : null)

// Hosts the player pulls from, so a hover can open the connections before the click.
export function videoOrigins(link) {
  if (ytId(link)) return ['https://www.youtube-nocookie.com', 'https://www.youtube.com', 'https://i.ytimg.com', 'https://www.google.com']
  if (vimeoId(link)) return ['https://player.vimeo.com', 'https://i.vimeocdn.com', 'https://f.vimeocdn.com', 'https://vod-adaptive-ak.vimeocdn.com']
  try { return [new URL(link).origin] } catch { return [] }
}
