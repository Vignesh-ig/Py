import type { TriggerConfig } from '@trigger.dev/sdk/v3'

export default {
  project: process.env.TRIGGER_PROJECT_REF || 'Py-Magica',
  runtime: 'node',
  logLevel: 'info',
  maxDuration: 600,
  dirs: ['./src/trigger'],
} satisfies TriggerConfig
