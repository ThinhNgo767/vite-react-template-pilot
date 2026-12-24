import "./CustomSelect.css";

import React, { useState } from "react";
import { AiFillCaretDown, AiFillCaretUp } from "react-icons/ai";

const CustomSelect = ({ data, value, onChange, changeId }) => {
  const [open, setOpen] = useState(false);

  // Dynamically find the selected option based on the parent's value
  const selectedOption = data.find((opt) => opt?.name === value) || data[0];

  const handleSelect = (option) => {
    onChange(option.name);
    changeId(option.id);
    setOpen(false);
  };

  return (
    <div className="custom-select">
      <div
        className="selected"
        onClick={() => {
          data.length > 0 ? setOpen((prev) => !prev) : () => {};
        }}
      >
        {selectedOption?.name ?? "--- empty ---"}
      </div>

      {open && (
        <ul>
          {data.map((opt) => (
            <li key={opt.id} onClick={() => handleSelect(opt)}>
              <span>{opt.name}</span>
            </li>
          ))}
        </ul>
      )}
      <button
        className="icon-arrow"
        onClick={() => {
          data.length > 0 ? setOpen((prev) => !prev) : () => {};
        }}
      >
        {open ? <AiFillCaretDown /> : <AiFillCaretUp />}
      </button>
    </div>
  );
};

export default CustomSelect;
