import { createLogger, format, transports, type Logform } from 'winston'

const serializeError = format((entry: Logform.TransformableInfo): Logform.TransformableInfo => {
  if (entry.error instanceof Error) {
    entry.error = {
      ...entry.error,
      name: entry.error.name,
      message: entry.error.message,
      stack: entry.error.stack,
    }
  }
  return entry
})

export const logger = createLogger({
  level: 'info',
  defaultMeta: { service: 'msf-swe' },
  format: format.combine(format.timestamp(), format.errors({ stack: true }), serializeError(), format.json()),
  transports: [new transports.Console({ stderrLevels: ['error'] })],
})
