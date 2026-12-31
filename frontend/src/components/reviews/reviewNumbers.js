const reviewNumberFormatter = new Intl.NumberFormat('ar-JO-u-nu-arab', {
  maximumFractionDigits: 2,
})

export function formatReviewNumber(value) {
  return reviewNumberFormatter.format(value)
}

export function formatReviewRating(value) {
  return `${formatReviewNumber(value)} / ${formatReviewNumber(5)}`
}
