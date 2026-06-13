import sqlite3

conn = sqlite3.connect('my_college999.db')
cursor = conn.cursor()  # 👈 Step 1: cursor banao

# Step 2: Table banao
cursor.execute('''
    CREATE TABLE IF NOT EXISTS students (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        age INTEGER,
        branch TEXT
    )
''')

# Step 3: Data daalo
cursor.execute("INSERT INTO students (name, age, branch) VALUES (?, ?, ?)",
               ("Bhumesh", 21, "BSc CS"))

conn.commit()  # 👈 Save karna mat bhoolo — yahi sabse common mistake hai
print("Table created and data inserted!")

conn.close()

conn = sqlite3.connect('my_college999.db')
cursor = conn.cursor()

# Saare students fetch karo
cursor.execute("SELECT * FROM students")

rows = cursor.fetchall()  # list of tuples milegi

for row in rows:
    print(row)

conn.close()