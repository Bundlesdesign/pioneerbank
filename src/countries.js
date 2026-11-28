import countryToCurrency from 'country-to-currency'

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' })

export const countries = Object.entries(countryToCurrency)
  .map(([code, currency]) => ({ code, currency, name: regionNames.of(code) }))
  .sort((left, right) => left.name.localeCompare(right.name))

export function getCurrencyForCountry(countryCode) {
  return countryToCurrency[countryCode] || null
}

export function getCountryName(countryCode) {
  return countries.find(({ code }) => code === countryCode)?.name || null
}
