// "How it works": a scene plays while it's on screen. And on a phone, the bar's Sign In button shows once the email field
// has gone under it.

const whileSeen = (selector: string, seen: (el: Element, on: boolean) => void, options?: IntersectionObserverInit): void => {
  const observer = new IntersectionObserver((entries) => entries.forEach((e) => seen(e.target, e.isIntersecting)), options)
  document.querySelectorAll(selector).forEach((el) => observer.observe(el))
}

export function playHowItWorks(): void {
  whileSeen('.scene', (el, on) => el.classList.toggle('waiting', !on), { threshold: 0.6 })
  whileSeen('.front #email', (_, on) => document.querySelector('.front-bar')!.classList.toggle('away', !on), { rootMargin: '-60px 0px 0px' })
}
