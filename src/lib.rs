//! Product vocabulary and great-circle distance, compiled for the mobile browser.
const DEPARTMENTS: &[(&str, &str)] = &[
    ("milk eggs egg cheese yogurt yoghurt butter rice pasta apples apple bananas banana groceries coffee tea flour sugar water cereal fruit vegetables chocolate", "supermarket|convenience|grocery|greengrocer"),
    ("bread croissant croissants buns pastries cake bagel baguette", "bakery|supermarket"),
    ("aspirin ibuprofen medicine medicines paracetamol bandages sunscreen toothpaste shampoo", "pharmacy|chemist"),
    ("headphones earbuds charger chargers cable cables phone batteries electronics", "electronics|mobile_phone|computer"),
    ("hammer nails screws paint tools screwdriver drill hardware", "hardware|doityourself"),
    ("book books novel novels", "books"),
    ("shoes sneakers boots sandals", "shoes|sports"),
    ("flowers bouquet roses", "florist"),
];

static mut QUERY: [u8; 256] = [0; 256];

#[no_mangle]
pub extern "C" fn query_buffer() -> *mut u8 {
    std::ptr::addr_of_mut!(QUERY).cast()
}

fn categories(query: &str) -> String {
    let words = query.to_ascii_lowercase();
    let mut tags = Vec::new();
    for (terms, group) in DEPARTMENTS {
        if words.split(|c: char| !c.is_alphanumeric()).any(|w| terms.split_whitespace().any(|term| term == w)) {
            for tag in group.split('|') {
                if !tags.contains(&tag) { tags.push(tag); }
            }
        }
    }
    tags.join("|")
}

// A single browser thread owns this buffer. Input is overwritten with ASCII shop tags.
#[no_mangle]
pub extern "C" fn match_query(len: usize) -> usize {
    if len > 256 { return 0; }
    let buffer = unsafe { std::slice::from_raw_parts_mut(query_buffer(), 256) };
    let tags = categories(std::str::from_utf8(&buffer[..len]).unwrap_or(""));
    buffer[..tags.len()].copy_from_slice(tags.as_bytes());
    tags.len()
}

#[no_mangle]
pub extern "C" fn distance_km(lat: f64, lon: f64, other_lat: f64, other_lon: f64) -> f64 {
    let h = ((other_lat-lat).to_radians()/2.0).sin().powi(2)
        + lat.to_radians().cos()*other_lat.to_radians().cos()*((other_lon-lon).to_radians()/2.0).sin().powi(2);
    12742.0 * h.clamp(0.0, 1.0).sqrt().asin()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn radius_and_terms() {
        assert!(distance_km(0.,0.,0.0449,0.) < 5.);
        assert!(distance_km(0.,0.,0.0451,0.) > 5.);
        assert!(categories("Oat MILK").contains("supermarket"));
        assert_eq!(categories("silk"), "");
    }
}
