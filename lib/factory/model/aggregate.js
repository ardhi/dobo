import { getFilterAndOptions, execHook, execModelHook, execDynHook } from './helper.js'
const action = 'aggregate'

async function aggregate (...args) {
  if (args.length === 0) return this.action(action, ...args)
  const { getDefaultValues } = this.app.dobo
  const [_filter = {}, params = {}, opts = {}] = args
  opts.dataOnly = opts.dataOnly ?? true
  const { dataOnly } = opts
  const { filter, options } = await getFilterAndOptions.call(this, _filter, opts, action)
  const { noResultSanitizer } = options
  await execHook.call(this, 'beforeAggregate', filter, params, options)
  await execModelHook.call(this, 'beforeAggregate', filter, params, options)
  await execDynHook.call(this, 'beforeAggregate', filter, params, options)
  const result = (await this.adapter._aggregate(this, filter, params, options)) ?? {}
  const { warnings } = getDefaultValues(options)
  if (!warnings) delete result.warnings
  if (!noResultSanitizer) {
    for (const idx in result.data) {
      result.data[idx] = await this.sanitizeStatRecord(result.data[idx], filter, params, options)
    }
  }
  await execDynHook.call(this, 'afterAggregate', filter, params, result, options)
  await execModelHook.call(this, 'afterAggregate', filter, params, result, options)
  await execHook.call(this, 'afterAggregate', filter, params, result, options)
  return dataOnly ? result.data : result
}

export default aggregate
