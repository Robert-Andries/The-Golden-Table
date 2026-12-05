import { useId, type ReactNode, type InputHTMLAttributes } from "react";
import styles from "./Input.module.css";

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  defaultText?: string | number;
}

export default function Input({
  name,
  type,
  defaultText,
  id,
  ...rest
}: Readonly<Props>): ReactNode {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className={styles.container}>
      <label className={styles.label} htmlFor={inputId}>{name}</label>
      <input
        id={inputId}
        className={styles.input}
        name={name}
        type={type}
        defaultValue={defaultText}
        {...rest}
      />
    </div>
  );
}
