import { SavedTest, NewTest } from '../types';

const DB_NAME = 'TindeqAsymmetryDB';
const DB_VERSION = 1;
const STORE_NAME = 'tests';

let db: IDBDatabase;

export const initDB = (): Promise<boolean> => {
  return new Promise((resolve, reject) => {
    if (db) {
      return resolve(true);
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = (event) => {
      console.error('Database error:', request.error);
      reject(false);
    };

    request.onsuccess = (event) => {
      db = request.result;
      resolve(true);
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const objectStore = db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
        objectStore.createIndex('username_date', ['username', 'date'], { unique: false });
      }
    };
  });
};

export const saveTest = (test: NewTest): Promise<number> => {
  return new Promise((resolve, reject) => {
    if (!db) {
      reject('DB not initialized');
      return;
    }
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.add(test);

    request.onsuccess = () => {
      resolve(request.result as number);
    };

    request.onerror = () => {
      console.error('Error saving test:', request.error);
      reject(request.error);
    };
  });
};

export const getTestsForUser = (username: string): Promise<SavedTest[]> => {
  return new Promise((resolve, reject) => {
    if (!db) {
        reject('DB not initialized');
        return;
    }
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const index = store.index('username_date');
    const range = IDBKeyRange.bound([username, new Date(0)], [username, new Date()]);
    const request = index.getAll(range);

    request.onsuccess = () => {
        // The result is not guaranteed to be sorted by date, let's sort it in memory
        const sortedResults = request.result.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        resolve(sortedResults as SavedTest[]);
    };

    request.onerror = () => {
        console.error('Error getting tests:', request.error);
        reject(request.error);
    };
  });
};

export const deleteTest = (id: number): Promise<boolean> => {
    return new Promise((resolve, reject) => {
        if (!db) {
            reject('DB not initialized');
            return;
        }
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.delete(id);

        request.onsuccess = () => {
            resolve(true);
        };

        request.onerror = () => {
            console.error('Error deleting test:', request.error);
            reject(request.error);
        };
    });
};

export const getAllUsernames = (): Promise<string[]> => {
    return new Promise((resolve, reject) => {
        if (!db) {
            reject('DB not initialized');
            return;
        }
        const transaction = db.transaction([STORE_NAME], 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.getAll();

        request.onsuccess = () => {
            const allTests = request.result as SavedTest[];
            const usernames = new Set(allTests.map(test => test.username));
            resolve(Array.from(usernames).sort());
        };

        request.onerror = () => {
            console.error('Error getting all tests for usernames:', request.error);
            reject(request.error);
        };
    });
};