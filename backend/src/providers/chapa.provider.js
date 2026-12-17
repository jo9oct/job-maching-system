import axios from 'axios';

import chapaConfig from '../config/chapa.js';

class ChapaProvider {
  constructor() {
    let baseUrl = chapaConfig.baseUrl || 'https://api.chapa.co/v1';
    if (!baseUrl.endsWith('/v1')) {
      baseUrl = `${baseUrl.replace(/\/+$/, '')}/v1`;
    }

    this.client = axios.create({
      baseURL: baseUrl,
      timeout: chapaConfig.timeout || 15000,
      headers: {
        Authorization: `Bearer ${chapaConfig.secretKey}`,
        'Content-Type': 'application/json',
      },
    });
  }

  async initializeTransaction(payload) {
    const response = await this.client.post(
      '/transaction/initialize',
      payload,
    );

    return response.data;
  }

  async verifyTransaction(txRef) {
    const response = await this.client.get(
      `/transaction/verify/${encodeURIComponent(txRef)}`,
    );

    return response.data;
  }

  async getTransactionEvents(txRef) {
    const response = await this.client.get(
      `/transaction/events/${encodeURIComponent(txRef)}`,
    );

    return response.data;
  }
}

export default new ChapaProvider();
