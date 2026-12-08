import { useTranslation as useCopyLanguage } from "react-i18next";
import { SAFETY_SECTIONS } from "../constants/accountSections";
import { websiteCopy as dc } from "../i18nCopy";
import { useState, useEffect, useRef } from "react"
import Icon from '@/components/icons/Icon.jsx';
import { mdiCheck, mdiClose, mdiPencil, mdiPlus, mdiPhone } from '@mdi/js';
import { useData } from "../hooks/useData";
import { useApi } from "../hooks/useApi";
import AccountLayout from "../components/ui/AccountLayout";
import SettingRow from "../components/ui/SettingRow";
import CircleIconButton from "../components/ui/CircleIconButton";
import Toggle from "../components/ui/Toggle";
import IconButton from "../components/ui/IconButton";
import { Input } from "../components/responsibility/ui/input";
import InlineError from "../components/ui/InlineError";
import { supportTel } from "../constants/support";
import { useRefreshNotice } from "../hooks/useRefreshNotice";
import { useWebsiteCopy } from "../hooks/useWebsiteCopy";

const items = SAFETY_SECTIONS
const panelTones = ["bg-surface-muted", "bg-surface-muted", "bg-surface-muted"]

// tel: numbers reachable from the Helpline section.
const helplines = [
    ["RCS Support", "Questions or issues with your ride.", supportTel()],
    ["Police", "National emergency number.", "112"],
    ["Ambulance", "Medical emergencies.", "108"],
]

const SafetyPage = () => {
    useCopyLanguage();
    const tr = useWebsiteCopy()
    const emergencyContact = useData(state => state.emergencyContact)
    const setEmergencyContact = useData(state => state.setEmergencyContact)
    const [selected, setSelected] = useState(0)
    const { getMe, updateEmergencyContact: updateEmergencyContactApi, getPreferences, updatePreferences } = useApi()
    const notifyRefreshFailed = useRefreshNotice(state => state.notifyRefreshFailed)
    const clearRefreshNotice = useRefreshNotice(state => state.clearRefreshNotice)
    const mountedRef = useRef(true)

    // The contact lives server-side; hydrate it so this page shows the real value.
    // On failure the persisted copy stays on screen, so this raises the ambient
    // notice rather than replacing the page — but it must not stay silent: this
    // is the number we call if something goes wrong on a ride, and someone who
    // just changed it elsewhere needs to know they may be looking at the old one.
    async function hydrateContact({ isRetry = false } = {}) {
        try {
            const me = await getMe()
            if (!mountedRef.current) return
            if (!me || me.error) throw new Error(me?.error || "Request failed")
            if (me.emergencyContact) setEmergencyContact(me.emergencyContact)
            if (isRetry) clearRefreshNotice()
        } catch {
            if (!mountedRef.current) return
            notifyRefreshFailed(
                dc("Couldn't refresh your safety details. Showing the last saved copy."),
                () => hydrateContact({ isRetry: true }),
            )
        }
    }

    useEffect(() => {
        mountedRef.current = true
        hydrateContact()
        return () => { mountedRef.current = false; clearRefreshNotice() }
    }, [])

    const [editingContact, setEditingContact] = useState(false)
    const [contactInput, setContactInput] = useState("")
    const [contactError, setContactError] = useState(null)
    const [savingContact, setSavingContact] = useState(false)
    const savingContactRef = useRef(false)

    const startEdit = () => { setEditingContact(true); setContactError(null); setContactInput(emergencyContact || "") }
    const cancelEdit = () => { setEditingContact(false); setContactError(null) }
    const saveContact = async () => {
        if (savingContactRef.current) return
        if (!/^\d{10}$/.test(contactInput)) { setContactError(tr("Enter a 10-digit number")); return }
        savingContactRef.current = true
        setSavingContact(true)
        setContactError(null)
        try {
            const res = await updateEmergencyContactApi(contactInput)
            if (res?.error) { setContactError(res.error); return }
            setEmergencyContact(contactInput)
            setEditingContact(false)
        } catch {
            setContactError(tr("Something went wrong. Please try again."))
        } finally {
            savingContactRef.current = false
            setSavingContact(false)
        }
    }

    const [autoShare, setAutoShare] = useState(false)
    const [autoShareLoading, setAutoShareLoading] = useState(true)
    const [autoShareSaving, setAutoShareSaving] = useState(false)
    const [autoShareError, setAutoShareError] = useState(null)

    useEffect(() => {
        let mounted = true
        getPreferences().then(data => {
            if (!mounted) return
            if (data?.error || typeof data?.autoShareLiveLocation !== 'boolean') {
                throw new Error(data?.error || "Request failed")
            }
            setAutoShare(data.autoShareLiveLocation)
            setAutoShareError(null)
        }).catch(() => {
            if (mounted) setAutoShareError(tr("Couldn't load your live-location preference."))
        }).finally(() => {
            if (mounted) setAutoShareLoading(false)
        })
        return () => { mounted = false }
    }, [])

    const toggleAutoShare = async () => {
        if (autoShareLoading || autoShareSaving) return
        const next = !autoShare
        setAutoShare(next)
        setAutoShareSaving(true)
        setAutoShareError(null)
        try {
            const res = await updatePreferences({ autoShareLiveLocation: next })
            if (res?.error) throw new Error(res.error)
        } catch {
            setAutoShare(!next)
            setAutoShareError(tr("Couldn't save this preference. Please try again."))
        } finally {
            setAutoShareSaving(false)
        }
    }

    return (
        <AccountLayout items={items.map(tr)} selected={selected} onSelect={setSelected} title={tr("Safety")}>
            <ul className="flex flex-col items-start gap-4 justify-center w-full">
                {selected === 0 && (
                    editingContact ? (
                        <li className="account-panel-motion w-full flex flex-col gap-2 select-none py-5 px-6 rounded-3xl bg-surface-muted">
                            <div className="w-full flex items-center gap-2">
                                <Input
                                    autoFocus
                                    disabled={savingContact}
                                    aria-label={tr("Emergency contact")}
                                    aria-invalid={Boolean(contactError)}
                                    aria-describedby={contactError ? "emergency-contact-error" : undefined}
                                    maxLength={10}
                                    type="tel"
                                    inputMode="numeric"
                                    value={contactInput}
                                    onChange={(e) => setContactInput(e.target.value.replace(/\D/g, "").slice(0, 10))}
                                    onPaste={(event) => {
                                        const digits = event.clipboardData.getData("text").replace(/\D/g, "")
                                        if (!digits) return
                                        event.preventDefault()
                                        const { selectionStart, selectionEnd } = event.currentTarget
                                        setContactInput((contactInput.slice(0, selectionStart) + digits + contactInput.slice(selectionEnd)).slice(0, 10))
                                    }}
                                    onKeyDown={(e) => { if (e.nativeEvent.isComposing || savingContact) return; if (e.key === "Enter") saveContact(); if (e.key === "Escape") cancelEdit() }}
                                    placeholder={dc("XXXXX XXXXX")}
                                />
                                <CircleIconButton ariaLabel={tr("Save emergency contact")} icon={mdiCheck} size={0.9} disabled={savingContact} onClick={saveContact} />
                                <IconButton disabled={savingContact} onClick={cancelEdit} aria-label={tr("Cancel editing")} className=""><Icon path={mdiClose} size={0.9} /></IconButton>
                            </div>
                            <InlineError id="emergency-contact-error" className="px-2">{contactError}</InlineError>
                        </li>
                    ) : (
                        <SettingRow tone={panelTones[selected]} trailing={<CircleIconButton ariaLabel={tr(emergencyContact ? "Edit emergency contact" : "Add emergency contact")} icon={emergencyContact ? mdiPencil : mdiPlus} size={emergencyContact ? 0.8 : 1} onClick={startEdit} />}>
                            <p className="text-base text-ink-muted">{tr("Emergency contact")}</p>
                            <h4 className="text-lg font-medium">{emergencyContact || tr("Not added yet")}</h4>
                        </SettingRow>
                    )
                )}
                {selected === 0 && (
                    <p className="text-sm text-ink-muted px-2">{tr("We'll reach this person if something goes wrong during a ride.")}</p>
                )}

                {selected === 1 && (
                    <SettingRow tone={panelTones[selected]} trailing={<Toggle aria-label={tr("Share my live location")} on={autoShare} disabled={autoShareLoading || autoShareSaving} onClick={toggleAutoShare} />}>
                        <h4 className="text-lg font-medium">{tr("Share my live location")}</h4>
                        <p className="text-base text-ink-muted">{tr("Let your emergency contact follow your ride in real time when a trip starts.")}</p>
                    </SettingRow>
                )}
                {selected === 1 && autoShareError && (
                    <li><InlineError className="px-2">{autoShareError}</InlineError></li>
                )}

                {selected === 2 && helplines.map(([title, desc, number]) => (
                    <SettingRow
                        key={title}
                        tone={panelTones[selected]}
                        trailing={<CircleIconButton ariaLabel={tr(title)} icon={mdiPhone} size={0.85} onClick={() => { window.location.href = `tel:${number}` }} />}
                    >
                        <h4 className="break-words text-lg font-medium">{tr(title)}</h4>
                        <p className="break-words text-base text-ink-muted">{tr(desc)}</p>
                    </SettingRow>
                ))}
            </ul>
        </AccountLayout>
    )
}

export default SafetyPage
