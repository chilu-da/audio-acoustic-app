import type { AudioParams } from '../types';

const DB_NAME = 'AudioAcousticDB';
const DB_VERSION = 1;
const STORE_NAME = 'files';
const FILE_KEY = 'latest_audio';
const PARAMS_KEY = 'audio_params';
const THEME_KEY = 'app_theme';

export class PersistenceManager {

    // --- Parameters (LocalStorage) ---

    saveParams(params: AudioParams): void {
        try {
            localStorage.setItem(PARAMS_KEY, JSON.stringify(params));
        } catch (e) {
            console.error('Failed to save params', e);
        }
    }

    loadParams(): AudioParams | null {
        const json = localStorage.getItem(PARAMS_KEY);
        if (!json) return null;
        try {
            return JSON.parse(json) as AudioParams;
        } catch (e) {
            return null;
        }
    }

    // --- Theme (LocalStorage) ---

    saveTheme(theme: string): void {
        localStorage.setItem(THEME_KEY, theme);
    }

    loadTheme(): string | null {
        return localStorage.getItem(THEME_KEY);
    }

    // --- Audio File (IndexedDB) ---

    private async openDB(): Promise<IDBDatabase> {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = (event) => {
                const db = (event.target as IDBOpenDBRequest).result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME);
                }
            };

            request.onsuccess = (event) => {
                resolve((event.target as IDBOpenDBRequest).result);
            };

            request.onerror = (event) => {
                reject((event.target as IDBOpenDBRequest).error);
            };
        });
    }

    async saveAudioFile(file: File): Promise<void> {
        const db = await this.openDB();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.put(file, FILE_KEY);

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    async loadAudioFile(): Promise<File | null> {
        try {
            const db = await this.openDB();
            return new Promise((resolve, reject) => {
                const transaction = db.transaction([STORE_NAME], 'readonly');
                const store = transaction.objectStore(STORE_NAME);
                const request = store.get(FILE_KEY);

                request.onsuccess = () => {
                    resolve(request.result as File || null);
                };
                request.onerror = () => reject(request.error);
            });
        } catch (e) {
            console.error('Failed to load DB', e);
            return null;
        }
    }
}
