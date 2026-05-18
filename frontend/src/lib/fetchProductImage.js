/**
 * fetchProductImage.js
 * Busca imagem Open Graph + título de uma URL de produto.
 * Usa o serviço público microlink.io (free tier: 50 req/dia/IP).
 *
 * Retorna: { imageUrl, productName, success }
 */

export async function fetchProductImage(url) {
  if (!url) return { imageUrl: null, productName: '', success: false }

  try {
    const apiUrl = `https://api.microlink.io/?url=${encodeURIComponent(url)}`
    const response = await fetch(apiUrl)
    if (!response.ok) throw new Error(`microlink ${response.status}`)
    const data = await response.json()

    if (data.status !== 'success' || !data.data) {
      return { imageUrl: null, productName: '', success: false }
    }

    const d = data.data
    const imageUrl = d.image?.url ?? d.logo?.url ?? null
    const productName = d.title ?? d.publisher ?? ''

    return { imageUrl, productName, success: !!imageUrl }
  } catch (err) {
    console.warn('fetchProductImage error:', err)
    return { imageUrl: null, productName: '', success: false, error: err.message }
  }
}
