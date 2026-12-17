import { client } from './api/client.gen'
import { appApiURL } from './env'

export function configureApiClient() {
  const honoUrl = appApiURL?.replace(/\/$/, '')
  if (honoUrl) {
    client.setConfig({ baseURL: honoUrl })
  }
}
