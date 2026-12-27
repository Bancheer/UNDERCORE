import { useState } from 'react';
import { explainError } from '../services/apiClient.js';

/** details of the API: [{ field, message }]. Only fields that the form really has. */
function getFieldErrors({ details = [] }, values) {
  return Object.fromEntries(
    details
      .filter(({ field }) => Object.hasOwn(values, field))
      .map(({ field, message }) => [field, message]),
  );
}

/**
 * State of a form: values, errors and saving.
 * validate(values): returns { fieldName: message }, an empty object when correct.
 * save(values): sends the values. A thrown error is shown above the buttons, and if the
 * server names the incorrect fields, next to those fields.
 */
export function useForm({ initialValues, validate, save }) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  /** Everything an Input or a Select needs to be controlled by this form. */
  function bind(name) {
    return {
      name,
      value: values[name],
      error: errors[name],
      onChange: (event) => {
        setValues({ ...values, [name]: event.target.value });
        setErrors({ ...errors, [name]: undefined });
      },
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const nextErrors = validate(values);
    setErrors(nextErrors);

    const firstInvalidName = Object.keys(nextErrors)[0];
    if (firstInvalidName) {
      formElement.elements[firstInvalidName].focus();
      return;
    }

    setIsSaving(true);
    setSubmitError(null);
    try {
      await save(values);
    } catch (error) {
      const fieldErrors = getFieldErrors(error, values);
      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length === 0) {
        setSubmitError(explainError(error));
      }
    }
    setIsSaving(false);
  }

  return { values, setValues, bind, handleSubmit, submitError, isSaving };
}
