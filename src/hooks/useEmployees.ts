import { useEffect, useState } from 'react'
import { EMPLOYEE_TABLE, type Employee, type EmployeeFormValues } from '@/types/employee'
import { notifyTransaction } from '@/utils/notify'
import { supabaseRest } from '@/utils/supabaseRest'
import { decryptPhone, encryptPhone } from '@/utils/crypto'

const sortByFirstName = (list: Employee[]) => [...list].sort((a, b) => a.f_name.localeCompare(b.f_name))

export function useEmployees() {
    const [employees, setEmployees] = useState<Employee[]>([])
    const [loading, setLoading] = useState(true)

   useEffect(() => {
    let active = true
    supabaseRest<Employee[]>(`${EMPLOYEE_TABLE}?select=*&order=f_name.asc`).then(
      async ({ ok, data }) => {
        if (!active) return
        if (ok && Array.isArray(data)) {
          const decrypted = await Promise.all(
            data.map(async (emp) => ({
              ...emp,
              phone: await decryptPhone(emp.phone),
            }))
          )
          if (!active) return
          setEmployees(sortByFirstName(decrypted))
        }
        setLoading(false)
      }
    )
    return () => {
    active = false
  }
}, [])
    
    const addEmployee = async (values: EmployeeFormValues) => {
    const payload: EmployeeFormValues = {
      ...values,
      phone: await encryptPhone(values.phone),
    }
    const { ok, data } = await supabaseRest<Employee[]>(EMPLOYEE_TABLE, {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(payload),
    })
    const rawNext: Employee = data?.[0] ?? { id: crypto.randomUUID(), ...payload }
    const next: Employee = {
      ...rawNext,
      phone: await decryptPhone(rawNext.phone),
    }
    setEmployees((prev) => sortByFirstName([...prev, next]))
    notifyTransaction(ok, 'Employee added', 'Failed to add employee')
  }
 

  const updateEmployee = async (id: string, values: EmployeeFormValues) => {
    const payload: EmployeeFormValues = {
      ...values,
      phone: await encryptPhone(values.phone),
    }

    const { ok } = await supabaseRest<Employee[]>(
      `${EMPLOYEE_TABLE}?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(payload),
      }
    )

    setEmployees((prev) =>
      sortByFirstName(prev.map((emp) => (emp.id === id ? { ...emp, ...values } : emp)))
    )
    notifyTransaction(ok, 'Employee updated', 'Failed to update employee')
  }

    const deleteEmployee = async (id: string) => {
        const { ok } = await supabaseRest<null>(`${EMPLOYEE_TABLE}?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' })
        setEmployees((prev) => prev.filter((emp) => emp.id !== id))
        notifyTransaction(ok, 'Employee deleted', 'Failed to delete employee')
    }

    return { employees, loading, addEmployee, updateEmployee, deleteEmployee }
}
