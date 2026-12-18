import { createMemo, For, Loading } from 'solid-js'
import { listModels } from '../api'

interface ModelSelectProps {
  value: string | null
  onChange: (model: string) => void
  disabled?: boolean
}

// While `value` is null the select shows the server's default model, and
// callers send `model() ?? undefined` - the server then falls back to that
// same default, so there's no need to copy it into the parent's state.
export default function ModelSelect(props: ModelSelectProps) {
  const models = createMemo(() => listModels())

  return (
    <Loading fallback={null}>
      <select
        class="model-select"
        value={props.value ?? models().default}
        disabled={props.disabled}
        onChange={(e) => props.onChange(e.currentTarget.value)}
      >
        <For each={models().models}>{(model) => <option value={model}>{model}</option>}</For>
      </select>
    </Loading>
  )
}
