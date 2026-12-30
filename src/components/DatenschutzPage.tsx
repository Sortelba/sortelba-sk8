import React from 'react';
// Eigener, fester Text (keine Nutzereingaben). Änderungen am Wortlaut nur in dieser Datei.
import datenschutzHtml from '../data/datenschutz.html?raw';

const DatenschutzPage: React.FC = () => {
  return (
    <div className="max-w-3xl mx-auto py-16 md:py-24 px-4">
      <div className="bg-white p-6 sm:p-12 rounded-lg border border-gray-200 shadow-sm">
        <div className="legal-text" dangerouslySetInnerHTML={{ __html: datenschutzHtml }} />
      </div>
    </div>
  );
};

export default DatenschutzPage;
