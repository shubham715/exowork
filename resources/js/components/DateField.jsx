import React, {useId, useRef} from 'react';
import ReactDatePicker from 'react-datepicker';
import {CalendarDays, ChevronLeft, ChevronRight} from 'lucide-react';
import 'react-datepicker/dist/react-datepicker.css';
import {dateValue, parseDateValue} from './date-utils.mjs';

const months = Array.from({length: 12}, (_, month) => new Date(2000, month, 1).toLocaleString('en-IN', {month: 'long'}));

/** Shared date-only field. Accepts/returns YYYY-MM-DD; bounds and opening date are optional. */
export default function DateField({name, label, value = '', onChange, minDate, maxDate, initialDate, error, hint, required = false, disabled = false}) {
    const id = useId();
    const picker = useRef(null);
    const selected = parseDateValue(value);
    const firstYear = minDate?.getFullYear() ?? new Date().getFullYear() - 100;
    const lastYear = maxDate?.getFullYear() ?? new Date().getFullYear() + 10;
    const years = Array.from({length: lastYear - firstYear + 1}, (_, offset) => lastYear - offset);
    const message = Array.isArray(error) ? error[0] : error;

    return <div className={`form-label reg-field exo-date-field ${message ? 'has-error' : ''}`}>
        <label htmlFor={id}>{label}{required && <em>*</em>}</label>
        <div className="exo-date-control">
            <ReactDatePicker ref={picker} id={id} name={name} selected={selected}
                onChange={date => onChange(dateValue(date))} dateFormat="dd/MM/yyyy" strictParsing
                placeholderText="DD/MM/YYYY" minDate={minDate} maxDate={maxDate}
                openToDate={selected || initialDate} disabled={disabled} required={required}
                autoComplete="off" ariaInvalid={message ? 'true' : undefined}
                ariaDescribedBy={message ? `${id}-error` : hint ? `${id}-hint` : undefined}
                className="exo-date-input" calendarClassName="exo-date-calendar"
                popperClassName="exo-date-popper" portalId="exo-date-popovers" popperPlacement="bottom-start"
                renderCustomHeader={({date, changeYear, changeMonth, decreaseMonth, increaseMonth, prevMonthButtonDisabled, nextMonthButtonDisabled}) =>
                    <div className="exo-date-navigation">
                        <button type="button" aria-label="Previous month" disabled={prevMonthButtonDisabled} onClick={decreaseMonth}><ChevronLeft size={18}/></button>
                        <select aria-label="Year" value={date.getFullYear()} onChange={e => changeYear(Number(e.target.value))}>
                            {years.map(year => <option key={year} value={year}>{year}</option>)}
                        </select>
                        <select aria-label="Month" value={date.getMonth()} onChange={e => changeMonth(Number(e.target.value))}>
                            {months.map((month, index) => <option key={month} value={index}>{month}</option>)}
                        </select>
                        <button type="button" aria-label="Next month" disabled={nextMonthButtonDisabled} onClick={increaseMonth}><ChevronRight size={18}/></button>
                    </div>}/>
            <button type="button" className="exo-date-open" aria-label={`Choose ${label.toLowerCase()}`} disabled={disabled} onClick={() => picker.current?.setOpen(true)}><CalendarDays size={19}/></button>
        </div>
        {hint && <small id={`${id}-hint`}>{hint}</small>}
        {message && <small id={`${id}-error`} className="reg-error" role="alert">{message}</small>}
    </div>;
}
