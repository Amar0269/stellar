import { useEffect, useState } from 'react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8080';

/** Polls the backend device registry, which is shared by virtual and real ESP32s. */
function useRoomsData() {
  const [rooms, setRooms] = useState({});
  const [devices, setDevices] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch(`${API}/api/data/overview`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` },
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || 'Unable to load IoT data.');
        if (!active) return;

        const nextRooms = {};
        for (const device of result.devices || []) {
          const room = nextRooms[device.roomId] ||= { devices: [] };
          room.devices.push({ deviceId: device.deviceId, online: device.online, lastSeen: device.lastSeen, isSimulation: device.isSimulation });
          room.isOnline = room.isOnline || device.online;
          for (const [type, reading] of Object.entries(device.readings || {})) {
            if (room[type] === undefined || new Date(reading.timestamp) > new Date(room.updatedAt)) {
              room[type] = reading.value;
              room.updatedAt = reading.timestamp;
            }
          }
          for (const type of device.sensors || []) {
            room[`${type}Threshold`] = device.thresholds?.[type];
          }
        }
        setRooms(nextRooms);
        setDevices(result.devices || []);
        setError(null);
      } catch (err) {
        if (active) setError(err.message || 'Unable to connect to the IoT service.');
      }
    };

    load();
    const timer = setInterval(load, 5000);
    return () => { active = false; clearInterval(timer); };
  }, []);

  return { rooms, devices, error };
}

export default useRoomsData;
