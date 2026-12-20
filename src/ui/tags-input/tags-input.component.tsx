import React, { useState } from "react";
import { Autocomplete, Chip, TextField } from "@mui/material";
import { useTranslation } from "react-i18next";
import { getTagError } from "@utils";
import { CloseIcon } from "../icons";

export interface TagsInputProps {
  id: string;
  tags: string[];
  options: string[];
  /** Deduplicated, in entry order; undefined when the last tag is removed. */
  onChange: (tags: string[] | undefined) => void;
  autoFocus?: boolean;
}

/**
 * Retain rejected input with its validation error. Exclude selected tags from suggestions; drop
 * uncommitted text on blur.
 */
export const TagsInput: React.FC<TagsInputProps> = ({ id, tags, options, onChange, autoFocus }) => {
  const { t } = useTranslation();
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  return (
    <Autocomplete
      id={id}
      multiple
      freeSolo
      filterSelectedOptions
      clearOnBlur
      disableClearable
      size="small"
      options={options}
      value={tags}
      inputValue={input}
      onInputChange={(_, value, reason) => {
        setInput(value);
        // "reset" empties the field after an entry or on blur; a rejected entry sets its error after.
        if (reason === "input" || reason === "reset") setError(null);
      }}
      onChange={(_, value) => {
        const next = Array.from(new Set(value.map((tag) => tag.trim()).filter(Boolean)));
        const added = next.find((tag) => !tags.includes(tag));
        const message = added ? getTagError(added) : null;
        setError(message);
        if (message) {
          // MUI clears the input before calling onChange; put the rejected text back.
          setInput(added);
          return;
        }
        onChange(next.length ? next : undefined);
      }}
      renderTags={(value, getTagProps) =>
        value.map((tag, index) => {
          const { key, ...tagProps } = getTagProps({ index });
          return (
            <Chip
              key={key}
              {...tagProps}
              label={tag}
              size="small"
              deleteIcon={<CloseIcon sx={{ fontSize: "12px" }} />}
            />
          );
        })
      }
      renderInput={(params) => (
        <TextField
          {...params}
          autoFocus={autoFocus}
          placeholder={tags.length ? undefined : t("ui.none")}
          error={!!error}
          helperText={error}
          FormHelperTextProps={{ sx: { mx: 0, fontSize: "12px", userSelect: "text" } }}
        />
      )}
      sx={{ "& .MuiInputBase-root": { minHeight: "30px", fontSize: "12px", py: "2px" } }}
    />
  );
};
