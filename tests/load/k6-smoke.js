import http from 'k6/http'
import { check, sleep } from 'k6'

export const options = {
  vus: 5,
  duration: '15s',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
  },
}

const BASE = __ENV.API_URL || 'http://127.0.0.1:4000/api/v1'

export default function () {
  const res = http.get(`${BASE}/health`)
  check(res, {
    'status is 200': (r) => r.status === 200,
    'database connected': (r) => JSON.parse(r.body).data.dependencies.database.status === 'connected',
  })
  sleep(1)
}
