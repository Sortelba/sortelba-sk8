import React from 'react';

interface SkateSpotsMapProps {
  hasConsent: boolean;
  onConsent: () => void;
  onOpenPrivacy: () => void;
}

// Google Maps wird erst nach der Zustimmung geladen, vorher geht keine Anfrage an Google.
const SkateSpotsMap: React.FC<SkateSpotsMapProps> = ({ hasConsent, onConsent, onOpenPrivacy }) => {
  if (hasConsent) {
    return (
      <iframe
        title="Skate Spots Karte"
        src="https://www.google.com/maps/d/u/0/embed?mid=12o-_NyQri8gq0pW09KzETCsq1ETRAZ4&ehbc=2E312F"
        className="w-full h-full border-0"
        allowFullScreen={true}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
      ></iframe>
    );
  }

  return (
    <div className="min-h-full flex items-center justify-center p-6 sm:p-8 bg-brand-light">
      <div className="max-w-lg text-center">
        <h3 className="text-xl font-bold text-brand-dark">Karte von Google Maps laden?</h3>
        <p className="mt-4 text-brand-gray">
          Die Karte kommt von Google. Wenn du sie lädst, wird deine IP-Adresse an Google übertragen, möglicherweise auch in die USA. Google kann außerdem Cookies setzen.
        </p>
        <p className="mt-4 text-sm text-brand-gray">
          Deine Zustimmung gilt nur, bis du die Seite neu lädst oder verlässt. Mehr dazu in der{' '}
          <button onClick={onOpenPrivacy} className="text-brand-primary hover:underline">Datenschutzerklärung</button>.
        </p>
        <button
          onClick={onConsent}
          className="mt-8 px-8 py-3 bg-brand-primary text-white font-bold rounded-lg hover:bg-blue-600 transition-transform transform hover:scale-105 duration-300 shadow-lg"
        >
          Zustimmen und Karte laden
        </button>
      </div>
    </div>
  );
};

export default SkateSpotsMap;
