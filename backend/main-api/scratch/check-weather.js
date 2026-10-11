const axios = require('axios');

async function checkWeather() {
    const cityLat = 24.86;
    const cityLon = 67.01;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${cityLat}&longitude=${cityLon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m&wind_speed_unit=kmh&temperature_unit=celsius`;
    
    try {
        const response = await axios.get(url);
        console.log(JSON.stringify(response.data, null, 2));
    } catch (error) {
        console.error(error);
    }
}

checkWeather();
