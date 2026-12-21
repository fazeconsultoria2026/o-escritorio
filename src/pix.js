function utf8Length(value) {
  return new TextEncoder().encode(value).length
}

function emvField(id, value) {
  const text = String(value)
  const length = utf8Length(text)
  if (length > 99) throw new Error(`Campo Pix ${id} excede o limite do padrão BR Code.`)
  return `${id}${String(length).padStart(2, '0')}${text}`
}

function normalizeMerchantText(value, maxLength) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)
}

export function generatePixPayload({ key, keyType, beneficiaryName, city, amount, txid }) {
  const cleanKey = String(key || '').trim()
  if (!cleanKey || !['cpf', 'cnpj', 'email', 'phone', 'random'].includes(keyType)) {
    throw new Error('Configure uma chave Pix e o tipo correspondente antes de gerar a cobrança.')
  }
  if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
    throw new Error('Informe um valor válido para gerar a cobrança Pix.')
  }
  const name = normalizeMerchantText(beneficiaryName, 25)
  const merchantCity = normalizeMerchantText(city, 15)
  if (!name || !merchantCity) {
    throw new Error('Informe o nome do recebedor e a cidade para gerar o QR Code Pix.')
  }
  if (utf8Length(cleanKey) > 77) throw new Error('A chave Pix excede o limite do padrão BR Code.')

  const value = Number(amount).toFixed(2)
  const transactionId = String(txid || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***'
  const merchantAccount = [
    emvField('00', 'BR.GOV.BCB.PIX'),
    emvField('01', cleanKey),
  ].join('')
  const additionalData = emvField('05', transactionId)
  const payload = [
    emvField('00', '01'),
    emvField('01', '11'),
    emvField('26', merchantAccount),
    emvField('52', '0000'),
    emvField('53', '986'),
    emvField('54', value),
    emvField('58', 'BR'),
    emvField('59', name),
    emvField('60', merchantCity),
    emvField('62', additionalData),
    '6304',
  ].join('')
  return `${payload}${crc16Ccitt(payload)}`
}

function crc16Ccitt(value) {
  let crc = 0xffff
  for (const byte of new TextEncoder().encode(value)) {
    crc ^= byte << 8
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1
      crc &= 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

export { normalizeMerchantText }
