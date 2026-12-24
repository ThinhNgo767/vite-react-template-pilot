import "./PilotAddAccount.css";
import CustomSelect from "../CustomSelect/CustomSelect";

import React from "react";
import { useState } from "react";

const uri = import.meta.env.VITE_URI_ROOT_API;
const serect = import.meta.env.VITE_SERECT_KEY;

export default function PilotAddAccount() {
  const [code, setCode] = useState("");
  const [dataList, setDataList] = useState([]);
  const [error, setError] = useState("");
  const [checked, setChecked] = useState(false);
  const [customer, setCustomer] = useState("");
  const [id, setId] = useState("");
  const [name, setName] = useState("");
  const [account, setAccount] = useState("");

  function messageErr(textErr) {
    setError(textErr);
    setTimeout(() => {
      setError("");
    }, 1500);
  }

  async function handleFetch() {
    setDataList([]);
    setError("");

    if (!code) {
      messageErr("Error!!!");
      return;
    }

    try {
      const res = await fetch(`${uri}/api/v1/pilot/account`, {
        headers: { "x-api-serect": serect, "x-security-code": code },
      });
      const data = await res.json();

      if (!data.ok) throw new Error(data.error);

      const list = data?.data;
      setDataList(list);
      setId(data?.data[0].id);
    } catch (err) {
      console.log(err);
      messageErr("Failed!!");
    }
  }

  return (
    <div className="pitlot-add flex">
      <div className="security_check flex">
        <input
          type="password"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          name="password"
          autoComplete="current-password"
          className="input_code"
        ></input>
        {error && <p style={{ color: "red" }}>{error}</p>}
      </div>

      <div className="select_box flex">
        <CustomSelect
          data={dataList}
          value={customer}
          onChange={(newVal) => {
            setCustomer(newVal);
          }}
          changeId={(newId) => {
            setId(newId);
          }}
        />
        <button onClick={() => handleFetch()} disabled={code === ""}>
          start
        </button>
      </div>
      <label htmlFor="add-acc" className="add-account flex">
        <input
          id="add-acc"
          type="checkbox"
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
        />
        <span>{checked ? "add khách mới" : "add tài khoản"}</span>
      </label>
      {}
      <form className="form-action">
        <div className="form-item flex">
          {checked ? (
            <label>
              <span>Name</span>
              <input
                type="text"
                name="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          ) : (
            <label>
              <span>ID</span>
              <input
                type="text"
                value={id}
                onChange={(e) => setId(e.target.value)}
                name="id"
              />
            </label>
          )}

          <label>
            <span>Account</span>
            <input type="text" name="account" />
          </label>
        </div>
        <div className="form_btn flex">
          <button type="submit">submit</button>
        </div>
      </form>
    </div>
  );
}
