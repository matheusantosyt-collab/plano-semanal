/**
 * Stops the browser from navigating to a file or link dropped anywhere that is not a board column.
 * Columns handle their own drops; everything else must not replace the app with the dropped content.
 */
export function blockStrayDrops(): () => void {
  const stop = (e: Event): void => e.preventDefault()
  window.addEventListener('dragover', stop)
  window.addEventListener('drop', stop)
  return () => {
    window.removeEventListener('dragover', stop)
    window.removeEventListener('drop', stop)
  }
}
