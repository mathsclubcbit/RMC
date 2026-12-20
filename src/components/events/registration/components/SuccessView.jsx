'use client';

import { motion } from 'framer-motion';
import Image from 'next/image';
import Link from 'next/link';
import { CheckCircle } from 'lucide-react';
import TicketDownloadButton from '../../TicketDownloadButton';

/**
 * SuccessView - Displayed after successful registration
 * @param {{ 
 *   event: object, 
 *   registrationId: string, 
 *   qrCodeUrl: string 
 * }} props
 */
export default function SuccessView({ event, registrationId, qrCodeUrl }) {
    const isOnlineSeminar =
        event?.eventType?.toLowerCase() === 'seminar' &&
        event?.venueType?.toLowerCase() === 'online';

    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="h-full flex flex-col items-center justify-center text-center py-10"
        >
            <motion.div
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 200, damping: 15, delay: 0.2 }}
                className="w-24 h-24 bg-teal/5 rounded-full flex items-center justify-center mb-8 ring-1 ring-teal/30 shadow-[0_0_60px_rgba(45,212,191,0.2)] relative"
            >
                <div className="absolute inset-0 bg-teal/10 rounded-full blur-xl animate-pulse" />
                <CheckCircle className="w-12 h-12 text-teal relative z-10" />
            </motion.div>

            <h2 className="text-4xl md:text-6xl font-serif italic font-black text-white mb-4 tracking-tighter px-4 leading-[0.9]">
                {event?.successMessage || "You're In."}
                <span className="text-teal not-italic ml-1">.</span>
            </h2>
            <p className="label-luxury opacity-30 mb-12">
                REGISTRATION PROTOCOL <span className="text-teal/60">COMPLETE</span>
            </p>

            {!isOnlineSeminar && (
                <div className="relative group mb-10">
                    <div className="absolute -inset-4 bg-teal/5 rounded-[3rem] blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-1000" />
                    <div className="glass-luxury p-10 rounded-[2.5rem] border border-white/10 shadow-[0_30px_60px_rgba(0,0,0,0.5)] relative overflow-hidden">
                        <div className="grain-overlay opacity-[0.03]" />
                        {qrCodeUrl && (
                            <div className="p-4 bg-white rounded-2xl relative z-10 shadow-2xl">
                                <Image
                                    src={qrCodeUrl}
                                    alt="QR"
                                    width={180}
                                    height={180}
                                    className="rounded-lg"
                                    unoptimized
                                />
                            </div>
                        )}
                    </div>
                </div>
            )}

            {isOnlineSeminar && (
                <p className="text-sm text-white/60 max-w-sm mb-8 leading-relaxed">
                    Your seat is confirmed! Session joining details will be sent to your registered email.
                </p>
            )}

            <div className="relative mb-12 group/id">
                <div className="bracket-tl opacity-40" />
                <div className="bracket-tr opacity-40" />
                <div className="bracket-bl opacity-40" />
                <div className="bracket-br opacity-40" />
                <p className="text-[10px] text-white/30 font-mono tracking-[0.4em] bg-white/[0.02] px-10 py-3 rounded-full uppercase">
                    {isOnlineSeminar ? 'Registration ID:' : 'Artifact ID:'}{' '}
                    <span className="text-teal font-black">{registrationId}</span>
                </p>
            </div>

            <div className="flex flex-col gap-4 w-full max-w-[320px]">
                {event?.eventType === 'Quiz' ? (
                    <>
                        <Link
                            href={`/quiz/${event.id}`}
                            className="px-8 py-5 bg-violet-500 hover:bg-violet-400 text-white text-[12px] font-black uppercase tracking-[0.3em] rounded-2xl shadow-[0_10px_30px_rgba(139,92,246,0.2)] transition-all flex items-center justify-center gap-4 group relative overflow-hidden ring-1 ring-violet-400/50"
                        >
                            <div className="absolute inset-0 bg-white/20 blur-xl opacity-0 group-hover:opacity-100 transition-opacity" />
                            START QUIZ
                        </Link>
                        {!isOnlineSeminar && (
                            <TicketDownloadButton
                                event={event}
                                ticketCode={registrationId}
                                qrCodeUrl={qrCodeUrl}
                            />
                        )}
                    </>
                ) : (
                    <>
                        {event?.whatsappLink && (
                            <a
                                href={event.whatsappLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-8 py-5 bg-teal/5 border border-teal/20 text-teal text-[10px] font-black uppercase tracking-[0.3em] rounded-2xl hover:bg-teal/10 hover:border-teal/50 shadow-[0_10px_30px_rgba(45,212,191,0.05)] transition-all flex items-center justify-center gap-4 group/wa relative overflow-hidden"
                            >
                                <div className="grain-overlay opacity-[0.05]" />
                                <svg className="w-4 h-4 fill-current transition-transform group-hover/wa:scale-110" viewBox="0 0 24 24">
                                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
                                </svg>
                                Secure Nexus Access
                            </a>
                        )}
                        {!isOnlineSeminar && (
                            <TicketDownloadButton
                                event={event}
                                ticketCode={registrationId}
                                qrCodeUrl={qrCodeUrl}
                            />
                        )}
                        <Link
                            href="/events"
                            className="px-8 py-5 bg-white/[0.02] border border-white/5 text-white/30 text-[10px] font-black uppercase tracking-[0.3em] rounded-2xl hover:bg-white/5 hover:text-white transition-all text-center mt-2 group relative overflow-hidden"
                        >
                            <div className="absolute inset-0 bg-gradient-to-r from-teal/0 via-teal/[0.02] to-teal/0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
                            Exit Nexus
                        </Link>
                    </>
                )}
            </div>
        </motion.div>
    );
}
