import React, { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { NOMINATION_CATEGORIES } from '../lib/categories.js'
import { isConfigured, supabase } from '../lib/supabase.js'
import Icon from './Icon.jsx'

const TOTAL_STEPS = NOMINATION_CATEGORIES.length + 2

// Garde uniquement les chiffres et retire l'indicatif (+225 / 00225),
// pour que « 07 01 02 03 04 » et « +225 0701020304 » comptent comme le même numéro.
const normalizePhone = (value) => {
  let digits = value.replace(/\D/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (digits.startsWith('225') && digits.length > 10) digits = digits.slice(3)
  return digits
}

const empty = {
  first_name: '',
  last_name: '',
  phone: '',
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

    const phone = normalizePhone(data.phone)
    if (phone.length < 8 || phone.length > 15) {
      e.phone = 'Entrez un numéro de téléphone valide'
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

    // Seules les nominations classiques sont envoyées.
    // La catégorie Diamant est exclue.
    const payload = {
      first_name: data.first_name.trim(),
      last_name: data.last_name.trim(),
      phone: normalizePhone(data.phone),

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
              'Ce numéro de téléphone a déjà été utilisé. Un seul envoi par personne.'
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

      document.getElementById('nominer')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    } catch {
      setServerError(
        'Connexion impossible. Vérifiez votre réseau et réessayez.'
      )
    }

    setSending(false)
  }

  const cat =
    step >= 1 && step <= NOMINATION_CATEGORIES.length
      ? NOMINATION_CATEGORIES[step - 1]
      : null

  const progress = done
    ? 100
    : (step / (TOTAL_STEPS - 1)) * 100

  return (
    <section className="section form-section" id="nominer">
      <div className="section-head">
        <p className="eyebrow">
          <span>✦</span> Votre voix compte <span>✦</span>
        </p>

        <h2>Faites vos nominations</h2>
      </div>

      {!isConfigured && (
        <p className="demo-note" role="alert">
          Mode démonstration : Supabase n'est pas connecté,
          les nominations ne sont pas enregistrées.
          Vérifiez le fichier .env puis relancez le site.
        </p>
      )}

      <div className="card">
        {!done && (
          <div
            className="progress"
            role="progressbar"
            aria-valuenow={Math.round(progress)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <motion.div
              className="progress-bar"
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.5 }}
            />
          </div>
        )}

        <AnimatePresence mode="wait" custom={dir}>
          {done ? (
            <motion.div
              key="done"
              className="success"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7 }}
            >
              <motion.span
                className="seal"
                initial={{ scale: 0, rotate: -40 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{
                  type: 'spring',
                  stiffness: 160,
                  damping: 12,
                  delay: 0.2,
                }}
              >
                <Icon name="check" size={38} stroke={2} />
              </motion.span>

              <h3>Merci {data.first_name.trim()} !</h3>

              <p>
                Vos nominations ont bien été enregistrées.
                <br />
                Rendez-vous le <strong>24 décembre 2026</strong>
                {' '}pour la grande soirée.
              </p>

              <div className="confetti" aria-hidden="true">
                {Array.from({ length: 24 }).map((_, i) => (
                  <i key={i} style={{ '--i': i }} />
                ))}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key={step}
              custom={dir}
              initial={{ opacity: 0, x: dir * 50 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: dir * -50 }}
              transition={{ duration: 0.35 }}
              className="step"
            >
              {step === 0 && (
                <>
                  <h3 className="step-title">
                    Faisons connaissance
                  </h3>

                  <p className="step-sub">
                    Vos informations nous servent uniquement
                    à garantir un envoi par personne.
                  </p>

                  <div className="grid-2">
                    <Field
                      label="Prénom"
                      error={errors.first_name}
                    >
                      <input
                        value={data.first_name}
                        onChange={(e) =>
                          set('first_name', e.target.value)
                        }
                        autoComplete="given-name"
                        placeholder="Ex. Awa"
                      />
                    </Field>

                    <Field
                      label="Nom"
                      error={errors.last_name}
                    >
                      <input
                        value={data.last_name}
                        onChange={(e) =>
                          set('last_name', e.target.value)
                        }
                        autoComplete="family-name"
                        placeholder="Ex. Koné"
                      />
                    </Field>
                  </div>

                  <Field label="Numéro de téléphone" error={errors.phone}>
                    <input
                      type="tel"
                      inputMode="tel"
                      value={data.phone}
                      onChange={(e) =>
                        set('phone', e.target.value)
                      }
                      autoComplete="tel"
                      placeholder="Ex. 07 01 02 03 04"
                    />
                  </Field>
                </>
              )}

              {cat && (
                <>
                  <div className="cat-head">
                    <span className="cat-icon big">
                      <Icon name={cat.icon} size={34} />
                    </span>

                    <p className="count">
                      Distinction {step} / {NOMINATION_CATEGORIES.length}
                    </p>

                    <h3 className="step-title">
                      {cat.title}
                    </h3>

                    <p className="step-sub">
                      {cat.desc}
                    </p>
                  </div>

                  <Field label="Nom de votre nominé(e)">
                    <input
                      autoFocus
                      value={data[cat.key]}
                      onChange={(e) =>
                        set(cat.key, e.target.value)
                      }
                      onKeyDown={(e) =>
                        e.key === 'Enter' && next()
                      }
                      placeholder="Prénom et nom"
                      maxLength={120}
                    />
                  </Field>

                  <p className="hint">
                    Vous pouvez passer cette distinction si vous le souhaitez.
                  </p>
                </>
              )}

              {step === TOTAL_STEPS - 1 && (
                <>
                  <h3 className="step-title">
                    Votre sélection
                  </h3>

                  <p className="step-sub">
                    Vérifiez vos choix avant de valider.
                    Ils ne pourront plus être modifiés.
                  </p>

                  <ul className="recap">
                    {NOMINATION_CATEGORIES.map((c, i) => (
                      <li key={c.key}>
                        <button
                          type="button"
                          onClick={() => go(i + 1)}
                          className="recap-row"
                        >
                          <span className="recap-cat">
                            {c.title}
                          </span>

                          <span
                            className={
                              data[c.key].trim()
                                ? 'recap-name'
                                : 'recap-name empty'
                            }
                          >
                            {data[c.key].trim() || 'Non renseigné'}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>

                  <p className="hint">
                    Le Diamant du gala ne fait pas partie
                    de ces nominations. Les nominations  pour cette
                    categorie auront lieu le 24 décembre 2026,
                    pendant la cérémonie.
                  </p>

                  {serverError && (
                    <p className="error banner">
                      {serverError}
                    </p>
                  )}
                </>
              )}

              <div className="actions">
                {step > 0 ? (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => go(step - 1)}
                  >
                    <Icon name="back" size={18} />
                    Retour
                  </button>
                ) : (
                  <span />
                )}

                {step < TOTAL_STEPS - 1 ? (
                  <button
                    type="button"
                    className="btn btn-gold"
                    onClick={next}
                  >
                    {cat && !data[cat.key].trim()
                      ? 'Passer'
                      : 'Continuer'}
                    <Icon name="arrow" size={18} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-gold"
                    onClick={submit}
                    disabled={sending}
                  >
                    {sending
                      ? 'Envoi en cours…'
                      : 'Valider mes nominations'}
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  )
}

function Field({ label, error, children }) {
  return (
    <label className={'field' + (error ? ' has-error' : '')}>
      <span className="field-label">{label}</span>
      {children}
      {error && <span className="error">{error}</span>}
    </label>
  )
}
