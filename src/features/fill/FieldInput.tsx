import { useApp } from '../../app-context';
import type { FormField } from '../../lib/pdf/jobs';

interface Props {
  field: FormField;
  number: number;
  value: string[];
  idFor: (option?: string) => string;
  onActive: (id: string) => void;
  onChange: (value: string[]) => void;
}

/** The control that suits a field of the PDF, with the same number as in the list of fields. */
export function FieldInput({ field, number, value, idFor, onActive, onChange }: Props) {
  const { t } = useApp();
  const id = idFor();
  const label = `${number}. ${field.label}${field.required ? ` (${t('fill.required')})` : ''}`;
  const shared = { id, onFocus: () => onActive(id), onBlur: () => onActive('') };

  if (field.kind === 'check') {
    return (
      <label className="check">
        <input
          {...shared}
          type="checkbox"
          checked={value.length > 0}
          onChange={(event) => onChange(event.currentTarget.checked ? ['on'] : [])}
        />
        {label}
      </label>
    );
  }
  if (field.kind === 'radio') {
    return (
      <fieldset>
        <legend>{label}</legend>
        {[{ value: '', label: t('fill.noChoice') }, ...field.options].map((option) => (
          <label key={option.value} className="check">
            <input
              id={idFor(option.value)}
              type="radio"
              name={id}
              checked={(value[0] ?? '') === option.value}
              onFocus={() => onActive(idFor(option.value))}
              onBlur={() => onActive('')}
              onChange={() => onChange(option.value === '' ? [] : [option.value])}
            />
            {option.label}
          </label>
        ))}
      </fieldset>
    );
  }
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {field.kind === 'one' && (
        <select
          {...shared}
          className="input"
          value={value[0] ?? ''}
          onChange={(event) => onChange([event.currentTarget.value])}
        >
          <option value="">{t('fill.noChoice')}</option>
          {field.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
      {field.kind === 'some' && (
        <select
          {...shared}
          className="input"
          multiple
          value={value}
          onChange={(event) => onChange([...event.currentTarget.selectedOptions].map((option) => option.value))}
        >
          {field.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
      {field.kind === 'long' && (
        <textarea
          {...shared}
          className="input text-area"
          rows={4}
          maxLength={field.maxLength}
          value={value[0] ?? ''}
          onChange={(event) => onChange([event.currentTarget.value])}
        />
      )}
      {field.kind === 'text' && (
        <input
          {...shared}
          className="input"
          type="text"
          autoComplete="off"
          maxLength={field.maxLength}
          value={value[0] ?? ''}
          onChange={(event) => onChange([event.currentTarget.value])}
        />
      )}
    </div>
  );
}
