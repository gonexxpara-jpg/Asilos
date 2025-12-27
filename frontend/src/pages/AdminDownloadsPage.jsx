import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Download, Rocket, Edit3, RefreshCw, AlertTriangle, Globe } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export const AdminDownloadsPage = ({ store }) => {
  const [downloads, setDownloads] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDownloads = async () => {
      try {
        const res = await axios.get(`${API}/admin/downloads`, {
          headers: { Authorization: `Bearer ${store.token}` }
        });
        setDownloads(res.data.downloads || []);
      } catch (error) {
        console.error('Error loading downloads:', error);
      }
      setLoading(false);
    };
    loadDownloads();
  }, [store.token]);

  const handleDownload = (filename) => {
    const link = document.createElement('a');
    link.href = `${API}/admin/download/${filename}`;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Downloads</h1>
      </div>

      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h2 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
          <Rocket className="w-5 h-5 text-blue-400" />
          Available Downloads
        </h2>
        <p className="text-slate-400 text-sm mb-6">
          Download the complete source code and documentation for deployment.
        </p>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <RefreshCw className="w-6 h-6 text-blue-400 animate-spin" />
          </div>
        ) : downloads.length === 0 ? (
          <div className="text-center py-8">
            <AlertTriangle className="w-12 h-12 text-yellow-400 mx-auto mb-4" />
            <p className="text-slate-400">No download files available.</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {downloads.map((file) => (
              <div
                key={file.name}
                className="bg-slate-700/50 rounded-xl p-5 border border-slate-600 hover:border-blue-500 transition-colors"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className={`p-3 rounded-xl ${file.type === 'zip' ? 'bg-purple-500/20' : 'bg-blue-500/20'}`}>
                      {file.type === 'zip' ? (
                        <Download className="w-6 h-6 text-purple-400" />
                      ) : (
                        <Edit3 className="w-6 h-6 text-blue-400" />
                      )}
                    </div>
                    <div>
                      <h3 className="text-white font-medium">{file.name}</h3>
                      <p className="text-slate-400 text-sm">{file.size}</p>
                    </div>
                  </div>
                </div>
                <p className="text-slate-400 text-sm mb-4">
                  {file.type === 'zip' 
                    ? 'Complete source code package ready for deployment.' 
                    : 'Deployment guide with step-by-step instructions.'}
                </p>
                <button
                  onClick={() => handleDownload(file.name)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-medium"
                >
                  <Download className="w-4 h-4" />
                  Download {file.type === 'zip' ? 'Source Code' : 'Documentation'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Deployment Quick Guide */}
      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h2 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
          <Globe className="w-5 h-5 text-green-400" />
          Quick Deployment Guide
        </h2>
        <div className="space-y-4 text-sm">
          {[
            { step: 1, title: 'Download Files', desc: 'Download the source code ZIP and documentation above.' },
            { step: 2, title: 'Set Up Environment', desc: 'Configure MongoDB, set environment variables for API keys.' },
            { step: 3, title: 'Install Dependencies', desc: 'Run pip install -r requirements.txt and yarn install.' },
            { step: 4, title: 'Start Services', desc: 'Start backend with uvicorn server:app and frontend with yarn start.' },
          ].map(({ step, title, desc }) => (
            <div key={step} className="flex items-start gap-3 p-3 bg-slate-700/50 rounded-lg">
              <span className="flex-shrink-0 w-6 h-6 flex items-center justify-center bg-blue-500/20 text-blue-400 rounded-full font-bold text-xs">
                {step}
              </span>
              <div>
                <p className="text-white font-medium">{title}</p>
                <p className="text-slate-400">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AdminDownloadsPage;
