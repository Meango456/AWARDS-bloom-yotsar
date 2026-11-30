import React, { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { NOMINATION_CATEGORIES } from '../lib/categories.js'
import { isConfigured, supabase } from '../lib/supabase.js'
import Icon from './Icon.jsx'

const TOTAL_STEPS = NOMINATION_CATEGORIES.length + 2

const empty = {
  first_name: '',
  last_name: '',
  ...Object.fromEntries(NOMINATION_CATEGORIES.map((c) => [c.key, ''])),
}

export default function NominationForm() {
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState(1)
  const [data, setData] = useState(empty)
  const [errors, setErrors] = useState({})
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const [serverError, setServerError] = useState('')

  const set = (k, v) => {
    setData((d) => ({ ...d, [k]: v }))
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }))
    if (serverError) setServerError('')
  }

  const filledCount = useMemo(
    () => NOMINATION_CATEGORIES.filter((c) => data[c.key].trim()).length,
    [data]
  )

  const validateIdentity = () => {
    const e = {}

    if (data.first_name.trim().length < 2) {
      e.first_name = 'Entrez votre prénom'
    }

    if (data.last_name.trim().length < 2) {
      e.last_name = 'Entrez votre nom'
    }

    setErrors(e)
    return Object.keys(e).length === 0
  }

  const go = (n) => {
    setDir(n > step ? 1 : -1)
    setStep(n)

    document.getElementById('nominer')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
  }

  const next = () => {
    if (step === 0 && !validateIdentity()) return

    go(Math.min(step + 1, TOTAL_STEPS - 1))
  }

  const submit = async () => {
    if (filledCount === 0) {
      setServerError('Nommez au moins une personne avant de valider.')
      return
    }

    setSending(true)
    setServerError('')

    // Seules les cinq nominations classiques sont envoyées.
    // La catégorie Diamant est exclue.
    const payload = {
      first_name: data.first_name.trim(),
      last_name: data.last_name.trim(),

      ...Object.fromEntries(
        NOMINATION_CATEGORIES.map((c) => [
          c.key,
          data[c.key].trim() || null,
        ])
      ),
    }

    try {
      if (!isConfigured) {
        await new Promise((r) => setTimeout(r, 900))

        console.warn(
          'Supabase non configuré : envoi simulé (mode démo).',
          payload
        )
      } else {
        const { error } = await supabase
          .from('nominations')
          .insert(payload)

        if (error) {
          console.error('Erreur Supabase :', error)

          if (error.code === '23505') {
            setServerError(
              'Cette adresse email a déjà été utilisée. Un seul envoi par personne.'
            )
          } else if (
            error.code === 'PGRST205' ||
            error.code === '42P01'
          ) {
            setServerError(
              "Table introuvable : vérifiez la table nominations dans Supabase."
            )
          } else if (error.code === 'PGRST204') {
            setServerError(
              "Une colonne attendue est absente de la table nominations. Vérifiez les colonnes dans Supabase."
            )
          } else if (error.code === '42501') {
            setServerError(
              "Envoi refusé par la base : vérifiez les règles d'accès Supabase."
            )
          } else {
            setServerError(
              `Une erreur est survenue (${error.code || error.message}). Merci de réessayer.`
            )
          }

          setSending(false)
          return
        }
      }

      setDone(true)

      document.getElementById('nominer')?.scrollIntoView
